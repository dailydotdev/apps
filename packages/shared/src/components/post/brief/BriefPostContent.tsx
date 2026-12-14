import classNames from 'classnames';
import type { ReactElement, RefObject } from 'react';
import React, { useMemo, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import {
  SendType,
  ToastSubject,
  useActions,
  useConditionalFeature,
  usePersonalizedDigest,
  usePlusSubscription,
  useToastNotification,
} from '../../../hooks';
import PostContentContainer from '../PostContentContainer';
import { BasePostContent } from '../BasePostContent';
import { formatDate, TimeFormatType } from '../../../lib/dateFormat';
import Markdown from '../../Markdown';
import type { Post } from '../../../graphql/posts';
import type { PostContentProps, PostNavigationProps } from '../common';
import { PostContainer } from '../common';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useViewPost } from '../../../hooks/post/useViewPost';
import { withPostById } from '../withPostById';
import { BriefPostHeaderActions } from './BriefPostHeaderActions';
import {
  Typography,
  TypographyColor,
  TypographyType,
} from '../../typography/Typography';
import { Pill } from '../../Pill';
import {
  AnalyticsIcon,
  ChecklistAIcon,
  OpenLinkIcon,
  TimerIcon,
} from '../../icons';
import { CollectionPillSources } from '../collection';
import { ProfileImageSize } from '../../ProfilePicture';
import { briefButtonBg, briefCardBg } from '../../../styles/custom';
import { plusUrl } from '../../../lib/constants';
import {
  Button,
  ButtonIconPosition,
  ButtonSize,
  ButtonVariant,
} from '../../buttons/Button';
import { LogEvent, Origin, TargetId } from '../../../lib/log';
import { featurePlusCtaCopy } from '../../../lib/featureManagement';
import { LottieAnimation } from '../../LottieAnimation';
import { briefFeatureList, PlusList } from '../../plus/PlusList';
import { HourDropdown } from '../../fields/HourDropdown';
import { RadioItem } from '../../fields/RadioItem';
import { Checkbox } from '../../fields/Checkbox';
import { isNullOrUndefined } from '../../../lib/func';
import type { PropsParameters } from '../../../types';
import { BRIEFING_SOURCE, briefSourcesLimit, PostType } from '../../../types';
import { UserPersonalizedDigestType } from '../../../graphql/users';
import { useLogContext } from '../../../contexts/LogContext';
import { sourceQueryOptions } from '../../../graphql/sources';
import { useLazyModal } from '../../../hooks/useLazyModal';
import { getPathnameWithQuery, labels } from '../../../lib';
import { LazyModal } from '../../modals/common/types';
import { getFirstName } from '../../../lib/user';
import Link from '../../utilities/Link';
import { ActionType } from '../../../graphql/actions';
import { BriefUpgradeAlert } from '../../../features/briefing/components/BriefUpgradeAlert';
import { BriefShareBand } from '../../../features/briefing/components/BriefShareBand';
import { BriefMustKnowSnapshotButton } from '../../../features/briefing/components/BriefMustKnowSnapshotButton';
import {
  BRIEF_BLOCK_SELECTOR,
  BRIEF_SOURCE_LINK_SELECTOR,
  getBriefBlockLabel,
} from '../../../features/briefing/briefBodyBlocks';
import { SelectionSnapshotBar } from '../../../features/snapshot/SelectionSnapshotBar';
import { ParagraphSnapshotButtons } from '../../../features/snapshot/ParagraphSnapshotButtons';
import type { BriefPostHeaderProps } from '../../../features/briefing/components/BriefPostHeader';
import { BriefPostHeader } from '../../../features/briefing/components/BriefPostHeader';
import type { NotificationChannel } from '../../../hooks/notifications/useNotificationSettings';
import useNotificationSettings from '../../../hooks/notifications/useNotificationSettings';
import { NotificationPreferenceStatus } from '../../../graphql/notifications';
import { isMutingDigestCompletely } from '../../notifications/utils';

type BriefPostContentRawProps = Omit<PostContentProps, 'post'> & { post: Post };

const BriefPostContentRaw = ({
  post,
  className = {},
  shouldOnboardAuthor,
  origin,
  position,
  inlineActions,
  onPreviousPost,
  onNextPost,
  onClose,
  postPosition,
  isFallback,
  customNavigation,
  backToSquad,
  isBannerVisible,
  isPostPage,
  shouldTrackView = true,
}: BriefPostContentRawProps): ReactElement => {
  const { notificationSettings: ns, toggleSetting } = useNotificationSettings();
  const { completeAction } = useActions();
  const router = useRouter();
  const { openModal } = useLazyModal();
  const { logEvent } = useLogContext();
  const { isPlus, logSubscriptionEvent } = usePlusSubscription();
  const { user, isAuthReady, isTokenValid } = useAuthContext();
  const isNotPlus = !isPlus && !!isAuthReady;
  const {
    value: { full: plusCta },
  } = useConditionalFeature({
    feature: featurePlusCtaCopy,
    shouldEvaluate: isNotPlus,
  });

  const { subject } = useToastNotification();
  const contentHtml = post.contentHtml ?? '';
  const postsCount = post.flags?.posts || 0;
  const sourcesCount = post.flags?.sources || 0;

  const isAuthor = user?.id === post.author?.id;
  const hasNavigation = !!onPreviousPost || !!onNextPost;
  const containerClass = classNames(
    '!max-w-3xl laptop:flex-row laptop:pb-0',
    className?.container,
  );

  const navigationProps: PostNavigationProps = {
    postPosition,
    onPreviousPost,
    onNextPost,
    post,
    onClose,
    inlineActions,
  };

  const onSendViewPost = useViewPost();

  const {
    getPersonalizedDigest,
    subscribePersonalizedDigest,
    unsubscribePersonalizedDigest,
  } = usePersonalizedDigest();
  const [digestTimeIndex, setDigestTimeIndex] = useState<number | undefined>(8);
  const briefBodyRef = useRef<HTMLDivElement>(null);

  const briefDigest = getPersonalizedDigest(UserPersonalizedDigestType.Brief);

  const { data: briefingSource } = useQuery({
    ...sourceQueryOptions({ sourceId: BRIEFING_SOURCE }),
    enabled: briefDigest?.type === UserPersonalizedDigestType.Brief,
  });

  if (
    !isNullOrUndefined(briefDigest) &&
    briefDigest?.preferredHour !== digestTimeIndex
  ) {
    setDigestTimeIndex(briefDigest?.preferredHour);
  }

  const onSubscribeDigest = async ({
    sendType,
    preferredHour,
  }: Partial<{
    type: UserPersonalizedDigestType;
    sendType: SendType;
    preferredHour: number;
  }>): Promise<void> => {
    const params: PropsParameters<typeof subscribePersonalizedDigest> = {
      type: UserPersonalizedDigestType.Brief,
      sendType: sendType ?? briefDigest?.flags?.sendType,
      hour: preferredHour ?? briefDigest?.preferredHour,
    };

    logEvent({
      event_name: LogEvent.ScheduleDigest,
      extra: JSON.stringify({
        hour: params.hour,
        timezone: user?.timezone,
        frequency: params.sendType,
        type: params.type,
      }),
    });

    const personalDigest = getPersonalizedDigest(
      UserPersonalizedDigestType.Digest,
    );

    if (personalDigest) {
      unsubscribePersonalizedDigest({
        type: UserPersonalizedDigestType.Digest,
      });
    }

    await subscribePersonalizedDigest(params);
  };

  useEffect(() => {
    if (!shouldTrackView || !post?.id || !user?.id || !isTokenValid) {
      return;
    }

    onSendViewPost(post.id);
  }, [post?.id, onSendViewPost, user?.id, shouldTrackView, isTokenValid]);

  const shouldManageSlack = router?.query?.lzym === LazyModal.SlackIntegration;

  useEffect(() => {
    if (!shouldManageSlack || !briefingSource) {
      return;
    }

    const searchParams = new URLSearchParams(window.location.search);
    searchParams.delete('lzym');

    router?.replace(
      router?.pathname,
      getPathnameWithQuery(`/posts/${post.slug ?? ''}`, searchParams),
      {
        shallow: true,
      },
    );

    openModal({
      type: LazyModal.SlackIntegration,
      props: {
        source: briefingSource,
        redirectPath: getPathnameWithQuery(
          `/posts/${post.slug ?? ''}`,
          new URLSearchParams({
            lzym: LazyModal.SlackIntegration,
          }),
        ),
        introTitle: labels.integrations.briefIntro.title,
        introDescription: labels.integrations.briefIntro.description,
      },
    });
  }, [shouldManageSlack, briefingSource, openModal, router, post?.slug]);

  useEffect(() => {
    if (post?.type !== PostType.Brief || !isAuthor) {
      return;
    }

    completeAction(ActionType.GeneratedBrief);
  }, [completeAction, post?.type, isAuthor]);

  let authorFirstName = getFirstName(post.author?.name ?? '');

  if (authorFirstName) {
    authorFirstName = `${authorFirstName}'s`;
  }

  if (!authorFirstName && post.author && user?.id === post.author.id) {
    authorFirstName = 'Your';
  }

  const toggleNotification = (type: NotificationChannel) => {
    if (!ns) {
      return;
    }

    const shouldUnsubscribe = isMutingDigestCompletely(ns, type);

    if (shouldUnsubscribe) {
      unsubscribePersonalizedDigest({
        type: UserPersonalizedDigestType.Brief,
      });
    } else if (!briefDigest) {
      onSubscribeDigest({
        sendType: SendType.Daily,
      });
    }

    toggleSetting('briefing_ready', type);
  };

  const headerProps: BriefPostHeaderProps = useMemo(
    () => ({
      kicker: post.title ?? '',
      heading: authorFirstName
        ? `${authorFirstName} presidential briefing`
        : 'Presidential briefing',
      stats: [
        ...(post.flags?.savedTime
          ? [
              {
                Icon: TimerIcon,
                label: `Save ${formatDate({
                  value: new Date(),
                  now: new Date(Date.now() + post.flags.savedTime * 60 * 1000),
                  type: TimeFormatType.LiveTimer,
                })} of reading`,
              },
            ]
          : []),
        ...(post.flags?.posts
          ? [
              {
                Icon: AnalyticsIcon,
                label: `${postsCount} posts analyzed`,
              },
            ]
          : []),
      ],
    }),
    [
      authorFirstName,
      post.flags?.posts,
      post.flags?.savedTime,
      post.title,
      postsCount,
    ],
  );

  const collectionSources = post.collectionSources ?? [];
  const fixedNavigationProps =
    position === 'fixed'
      ? {
          ...navigationProps,
          isBannerVisible: !!isBannerVisible,
          className: className?.fixedNavigation,
        }
      : undefined;

  return (
    <PostContentContainer
      hasNavigation={hasNavigation}
      className={containerClass}
      aria-live={subject === ToastSubject.PostContent ? 'polite' : 'off'}
      navigationProps={fixedNavigationProps}
    >
      <PostContainer
        className={classNames('relative', className?.content)}
        data-testid="postContainer"
      >
        <BasePostContent
          className={{
            ...className,
            onboarding: classNames(
              className?.onboarding,
              backToSquad && 'mb-6',
            ),
            navigation: {
              actions: className?.navigation?.actions,
              container: classNames('pt-6', className?.navigation?.container),
            },
          }}
          isPostPage={isPostPage}
          isFallback={isFallback}
          customNavigation={customNavigation}
          shouldOnboardAuthor={shouldOnboardAuthor}
          navigationProps={navigationProps}
          origin={origin}
          post={post}
        >
          <div className="my-6 flex flex-col gap-6">
            {!!user && !user?.isPlus && <BriefUpgradeAlert className="!mb-0" />}
            <BriefPostHeader {...headerProps}>
              <BriefPostHeaderActions
                post={post}
                onClose={onClose}
                origin={origin}
                contextMenuId="post-widgets-context"
                showShareButton
              />
            </BriefPostHeader>
            <div className="-mt-3 flex flex-wrap items-center gap-3 mobileXL:flex-nowrap">
              {!isNullOrUndefined(post.readTime) && (
                <Pill
                  className="rounded-20 border border-border-subtlest-tertiary px-2.5 py-2 font-normal"
                  label={
                    <div className="flex items-center gap-1">
                      <TimerIcon aria-hidden className="text-text-tertiary" />
                      <Typography type={TypographyType.Footnote}>
                        {post.readTime}m read
                      </Typography>
                    </div>
                  }
                />
              )}
              <div className="flex w-full items-center gap-1">
                {collectionSources.length > 0 && (
                  <CollectionPillSources
                    alwaysShowSources
                    sources={collectionSources}
                    totalSources={collectionSources.length}
                    size={ProfileImageSize.Size16}
                    limit={briefSourcesLimit}
                  />
                )}
                <Typography
                  type={TypographyType.Footnote}
                  color={TypographyColor.Tertiary}
                  truncate
                >
                  {sourcesCount ?? 0} Sources
                </Typography>
              </div>
            </div>
            <div ref={briefBodyRef}>
              <Markdown content={contentHtml} />
            </div>
            <SelectionSnapshotBar
              containerRef={briefBodyRef as RefObject<HTMLElement>}
              origin={Origin.BriefTextSelection}
              post={post}
            />
            <ParagraphSnapshotButtons
              ariaLabel={getBriefBlockLabel}
              containerRef={briefBodyRef as RefObject<HTMLElement>}
              omit={BRIEF_SOURCE_LINK_SELECTOR}
              origin={Origin.BriefParagraph}
              post={post}
              selector={BRIEF_BLOCK_SELECTOR}
            />
            <BriefMustKnowSnapshotButton
              containerRef={briefBodyRef as RefObject<HTMLElement>}
              post={post}
            />
            <BriefShareBand post={post} />
            {isNotPlus && (
              <div className="flex w-full rounded-12 border border-white bg-transparent">
                <div
                  style={{
                    background: briefCardBg,
                  }}
                  className="flex w-full flex-col flex-wrap justify-between gap-3 rounded-12 border-4 border-black p-6"
                >
                  <LottieAnimation
                    className="-m-4 h-20 w-20"
                    src="/robot-loving.json"
                  />
                  <Typography type={TypographyType.Title2} bold>
                    You just got a taste of what daily.dev Plus can do
                  </Typography>
                  <Typography type={TypographyType.Callout}>
                    Fast, high-signal briefings delivered straight to you. Want
                    unlimited access? Let&apos;s make it official.
                  </Typography>
                  <PlusList
                    className="!p-0"
                    items={briefFeatureList}
                    icon={ChecklistAIcon}
                  />
                  <Link href={plusUrl} passHref>
                    <Button
                      style={{
                        background: briefButtonBg,
                      }}
                      className="w-full"
                      tag="a"
                      type="button"
                      variant={ButtonVariant.Primary}
                      size={ButtonSize.Small}
                      onClick={() => {
                        logSubscriptionEvent({
                          event_name: LogEvent.UpgradeSubscription,
                          target_id: TargetId.Brief,
                        });
                      }}
                    >
                      {plusCta}
                    </Button>
                  </Link>
                </div>
              </div>
            )}
            {post?.content && isPlus && (
              <div className="flex w-full rounded-12 border border-white bg-transparent">
                <div
                  style={{
                    background: briefCardBg,
                  }}
                  className="flex w-full flex-col flex-wrap justify-between gap-3 rounded-12 border-4 border-black p-6"
                >
                  <Typography type={TypographyType.Title2} bold>
                    Customize your presidential briefing
                  </Typography>
                  <Typography type={TypographyType.Callout}>
                    Update how, when, and where you receive your briefings. This
                    will replace your current daily.dev digest settings. You can
                    tweak it anytime via settings.
                  </Typography>
                  <HourDropdown
                    className={{
                      button: '!max-w-40',
                    }}
                    hourIndex={digestTimeIndex ?? 0}
                    setHourIndex={(index) => {
                      onSubscribeDigest({
                        preferredHour: index,
                        sendType:
                          briefDigest?.flags?.sendType ?? SendType.Daily,
                      });
                    }}
                  />
                  <RadioItem
                    className={{
                      wrapper: 'w-full',
                      content: 'flex-row-reverse justify-between !px-0',
                    }}
                    disabled={false}
                    name="daily"
                    checked={briefDigest?.flags?.sendType === SendType.Daily}
                    onChange={() => {
                      onSubscribeDigest({
                        sendType: SendType.Daily,
                      });
                    }}
                  >
                    Auto-generate daily
                  </RadioItem>
                  <RadioItem
                    className={{
                      wrapper: 'w-full',
                      content: 'flex-row-reverse justify-between !px-0',
                    }}
                    name="workdays"
                    checked={briefDigest?.flags?.sendType === SendType.Workdays}
                    onChange={() => {
                      onSubscribeDigest({
                        sendType: SendType.Workdays,
                      });
                    }}
                  >
                    Auto-generate on workdays
                  </RadioItem>
                  <RadioItem
                    className={{
                      wrapper: 'w-full',
                      content: 'flex-row-reverse justify-between !px-0',
                    }}
                    name="weekly"
                    checked={briefDigest?.flags?.sendType === SendType.Weekly}
                    onChange={() => {
                      onSubscribeDigest({
                        sendType: SendType.Weekly,
                      });
                    }}
                  >
                    Auto-generate weekly
                  </RadioItem>
                  <Typography bold type={TypographyType.Callout}>
                    Receive via
                  </Typography>
                  <Checkbox
                    className="flex-row-reverse !px-0"
                    name="in-app"
                    checked={
                      ns?.briefing_ready?.inApp ===
                      NotificationPreferenceStatus.Subscribed
                    }
                    onToggleCallback={() => {
                      toggleNotification('inApp');
                    }}
                  >
                    In app
                  </Checkbox>
                  <Checkbox
                    className="flex-row-reverse !px-0"
                    name="email"
                    checked={
                      ns?.briefing_ready?.email ===
                      NotificationPreferenceStatus.Subscribed
                    }
                    onToggleCallback={() => {
                      toggleNotification('email');
                    }}
                  >
                    Email
                  </Checkbox>
                  <div className="flex items-center justify-between">
                    <Typography
                      color={TypographyColor.Tertiary}
                      type={TypographyType.Footnote}
                    >
                      Slack
                    </Typography>
                    <div>
                      <Button
                        type="text"
                        size={ButtonSize.Small}
                        variant={ButtonVariant.Subtle}
                        iconPosition={ButtonIconPosition.Right}
                        icon={<OpenLinkIcon />}
                        onClick={() => {
                          if (!briefingSource) {
                            return;
                          }

                          openModal({
                            type: LazyModal.SlackIntegration,
                            props: {
                              source: briefingSource,
                              redirectPath: getPathnameWithQuery(
                                `/posts/${post.slug ?? ''}`,
                                new URLSearchParams({
                                  lzym: LazyModal.SlackIntegration,
                                }),
                              ),
                              introTitle: labels.integrations.briefIntro.title,
                              introDescription:
                                labels.integrations.briefIntro.description,
                            },
                          });
                        }}
                      >
                        Manage integrations
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </BasePostContent>
      </PostContainer>
    </PostContentContainer>
  );
};

export const BriefPostContent = withPostById(BriefPostContentRaw);
