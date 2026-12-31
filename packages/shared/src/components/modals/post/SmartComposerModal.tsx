import type { ReactElement } from 'react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import classNames from 'classnames';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import type { LazyModalCommonProps } from '../common/Modal';
import { Modal } from '../common/Modal';
import { ModalKind, ModalSize } from '../common/types';
import { Button, ButtonColor, ButtonVariant } from '../../buttons/Button';
import CloseButton from '../../CloseButton';
import { ButtonSize } from '../../buttons/common';
import { ProfileImageSize, ProfilePicture } from '../../ProfilePicture';
import {
  InfoIcon,
  MarkdownIcon,
  MaximizeIcon,
  MinimizeIcon,
} from '../../icons';
import { IconSize } from '../../Icon';
import { Tooltip } from '../../tooltip/Tooltip';
import { Switch } from '../../fields/Switch';
import { Drawer, DrawerPosition } from '../../drawers/Drawer';
import { labels } from '../../../lib/labels';
import { scheduledPostsUrl } from '../../../lib/constants';
import { isIOSNative, isPWA } from '../../../lib/func';
import { useAuthContext } from '../../../contexts/AuthContext';
import { useLogContext } from '../../../contexts/LogContext';
import { useSettingsContext } from '../../../contexts/SettingsContext';
import type { WriteFormTab } from '../../fields/form/common';
import { LogEvent } from '../../../lib/log';
import { useViewSize, ViewSize } from '../../../hooks';
import { useIsPhone } from '../../../hooks/useViewSize';
import { usePrompt } from '../../../hooks/usePrompt';
import { useCloseOnBack } from '../../../hooks/useCloseOnBack';
import type { ApiErrorResult } from '../../../graphql/common';
import type { ExternalLinkPreview, Post } from '../../../graphql/posts';
import { PostType } from '../../../graphql/posts';
import type { Squad } from '../../../graphql/sources';
import { getPostByIdKey } from '../../../lib/query';
import { moderationRequired } from '../../squads/utils';
import { AudienceChip } from '../../post/composer/AudienceChip';
import { KindModePicker } from '../../post/composer/KindModePicker';
import {
  TextForm,
  type TextFormCover,
  type TextFormHandle,
} from '../../post/composer/TextForm';
import { LinkForm } from '../../post/composer/LinkForm';
import { AiWrittenWarning } from '../../post/composer/AiWrittenWarning';
import { PollForm } from '../../post/composer/PollForm';
import { useNotificationToggle } from '../../../hooks/notifications';
import {
  isUserAudience,
  useComposerAudience,
} from '../../post/composer/useComposerAudience';
import { useComposerSubmit } from '../../post/composer/useComposerSubmit';
import { useSchedulePost } from '../../post/schedule/useSchedulePost';
import { SchedulePostButton } from '../../post/schedule/SchedulePostButton';
import { ScheduledPostsNavButton } from '../../post/schedule/ScheduledPostsNavButton';
import {
  DEFAULT_LINK,
  DEFAULT_POLL,
  DEFAULT_TEXT,
  type ComposerKind,
  type LinkFormState,
  type PollFormState,
  type TextFormState,
} from '../../post/composer/types';
import { useDisableSpotlightShortcut } from '../../spotlight/SpotlightContext';
import { useTrackCompanyPageFirstPost } from '../../../features/squads/hooks/useTrackCompanyPageFirstPost';

// `defaultWriteTab` is persisted as the WriteFormTab *key* (e.g. "Share"), not
// the enum value ("Share a link") — see settings/composition.tsx which saves
// `value: key`. Map by key to mirror how squads/create.tsx reads it.
const writeFormTabKeyToKind: Record<keyof typeof WriteFormTab, ComposerKind> = {
  NewPost: 'text',
  Share: 'link',
  Poll: 'poll',
};

const isWriteFormTabKey = (value: string): value is keyof typeof WriteFormTab =>
  value in writeFormTabKeyToKind;

const resolveDefaultKind = (
  defaultWriteTab: string | undefined,
): ComposerKind =>
  defaultWriteTab && isWriteFormTabKey(defaultWriteTab)
    ? writeFormTabKeyToKind[defaultWriteTab]
    : 'text';

// An API error's own message carries the request variables, so the draft too.
const getSubmitErrorReason = (error: unknown): string => {
  const { response } = (error ?? {}) as Partial<ApiErrorResult>;
  if (response) {
    return response.errors?.[0]?.extensions?.code ?? 'API_ERROR';
  }
  return String(error);
};

export interface SmartComposerModalProps extends LazyModalCommonProps {
  initialUrl?: string;
  initialSquadHandle?: string;
  initialSquadId?: string;
  initialKind?: ComposerKind;
  initialTitle?: string;
  initialContent?: string;
  initialCommentary?: string;
  preview?: ExternalLinkPreview;
  editPost?: Post;
  onPosted?: () => void;
  // Off where the composer is the page itself, so back leaves the page.
  closeOnBack?: boolean;
}

export function SmartComposerModal({
  onRequestClose,
  initialUrl,
  initialSquadHandle,
  initialSquadId,
  initialKind,
  initialTitle,
  initialContent,
  initialCommentary,
  preview: initialPreview,
  editPost,
  onPosted,
  closeOnBack = true,
  ...props
}: SmartComposerModalProps): ReactElement {
  const { user, isAndroidApp } = useAuthContext();
  const { logEvent } = useLogContext();
  const router = useRouter();
  const isLaptop = useViewSize(ViewSize.Laptop);
  const isPhone = useIsPhone();
  const queryClient = useQueryClient();
  const { showPrompt } = usePrompt();
  const { shouldShowCta, isEnabled, onToggle, onSubmitted } =
    useNotificationToggle();
  const { flags, loadedSettings } = useSettingsContext();
  const isEditing = !!editPost;
  const [kind, setKind] = useState<ComposerKind>(() => {
    if (isEditing) {
      return editPost.type === PostType.Share ? 'link' : 'text';
    }
    if (initialUrl) {
      return 'link';
    }
    if (initialKind) {
      return initialKind;
    }
    return resolveDefaultKind(flags?.defaultWriteTab);
  });
  // Settings load async; if the modal opens before they're ready, apply the
  // user's default post type once they arrive — unless the user already picked.
  const hasUserChangedKind = useRef(false);
  const hasAppliedDefaultKind = useRef(loadedSettings);
  useEffect(() => {
    if (!loadedSettings || hasAppliedDefaultKind.current) {
      return;
    }
    hasAppliedDefaultKind.current = true;
    if (isEditing || initialUrl || initialKind || hasUserChangedKind.current) {
      return;
    }
    setKind(resolveDefaultKind(flags?.defaultWriteTab));
  }, [
    loadedSettings,
    isEditing,
    initialUrl,
    initialKind,
    flags?.defaultWriteTab,
  ]);
  const [text, setText] = useState<TextFormState>(() => {
    if (editPost) {
      return { title: editPost.title ?? '', body: editPost.content ?? '' };
    }
    return {
      title: initialTitle ?? DEFAULT_TEXT.title,
      body: initialContent ?? DEFAULT_TEXT.body,
    };
  });
  const editShare = editPost?.type === PostType.Share ? editPost : undefined;
  // A share posted without commentary carries the shared post's own title,
  // which is not the author's text and must not be offered back to them as if
  // it were.
  const editShareCommentary = ((): string => {
    if (!editShare) {
      return '';
    }
    if (!editShare.sharedPost) {
      return editShare.content ?? '';
    }
    return editShare.title === editShare.sharedPost.title
      ? ''
      : (editShare.title ?? '');
  })();
  const [link, setLink] = useState<LinkFormState>(() => {
    if (editShare) {
      return {
        ...DEFAULT_LINK,
        url: editShare.sharedPost?.permalink ?? '',
        commentary: editShareCommentary,
      };
    }
    return {
      ...DEFAULT_LINK,
      url: initialUrl ?? '',
      commentary: initialCommentary ?? DEFAULT_LINK.commentary,
    };
  });
  const [poll, setPoll] = useState<PollFormState>(DEFAULT_POLL);
  const [cover, setCover] = useState<TextFormCover | null>(() =>
    editPost?.image ? { preview: editPost.image } : null,
  );
  const [isExpanded, setIsExpanded] = useState(false);
  const [isMarkdownMode, setIsMarkdownMode] = useState(false);
  const textFormRef = useRef<TextFormHandle>(null);
  useDisableSpotlightShortcut();

  const isDirty = useMemo(() => {
    if (editShare) {
      return link.commentary.trim() !== editShareCommentary.trim();
    }
    if (editPost) {
      if (text.title !== (editPost.title ?? '')) {
        return true;
      }
      if (text.body !== (editPost.content ?? '')) {
        return true;
      }
      if (cover?.file) {
        return true;
      }
      if (!cover && editPost.image) {
        return true;
      }
      return false;
    }
    if (cover) {
      return true;
    }
    const isChanged = (value: string, initial: string | undefined) =>
      value.trim() !== (initial ?? '').trim();
    if (
      isChanged(text.title, initialTitle) ||
      isChanged(text.body, initialContent)
    ) {
      return true;
    }
    if (
      isChanged(link.url, initialUrl) ||
      isChanged(link.commentary, initialCommentary)
    ) {
      return true;
    }
    if (poll.question.trim() || poll.options.some((option) => option.trim())) {
      return true;
    }
    return false;
  }, [
    cover,
    text,
    link,
    poll,
    editPost,
    editShare,
    editShareCommentary,
    initialTitle,
    initialContent,
    initialUrl,
    initialCommentary,
  ]);

  const confirmDiscardIfDirty = useCallback(async () => {
    if (!isDirty) {
      return true;
    }

    return showPrompt({
      title: isEditing ? 'Discard changes?' : 'Discard draft?',
      description:
        'You have unsaved changes. Are you sure you want to discard them?',
      okButton: {
        title: 'Discard',
        variant: ButtonVariant.Primary,
        color: ButtonColor.Ketchup,
      },
      cancelButton: { title: 'Keep editing' },
    });
  }, [isDirty, isEditing, showPrompt]);

  const handleClose = useCallback(
    async (event?: React.MouseEvent | React.KeyboardEvent) => {
      if (!(await confirmDiscardIfDirty())) {
        return;
      }

      logEvent({
        event_name: LogEvent.CloseSmartComposer,
        extra: JSON.stringify({ kind, isDirty }),
      });
      onRequestClose?.(event);
    },
    [confirmDiscardIfDirty, isDirty, kind, logEvent, onRequestClose],
  );

  const isAskingOnBack = useRef(false);
  const { restore: restoreBackEntry, release: releaseBackEntry } =
    useCloseOnBack({
      enabled: closeOnBack,
      onBack: () => {
        if (!isDirty) {
          handleClose();
          return;
        }

        restoreBackEntry();
        if (isAskingOnBack.current) {
          return;
        }
        isAskingOnBack.current = true;
        handleClose().finally(() => {
          isAskingOnBack.current = false;
        });
      },
    });

  const navigateAway = useCallback(
    async (url: string) => {
      await releaseBackEntry();
      router.push(url);
    },
    [releaseBackEntry, router],
  );

  const handleViewScheduled = useCallback(async () => {
    // Never trade an in-progress draft for the scheduled posts list: open the
    // list in a new tab and leave the composer as it is. The native app
    // wrappers and installed PWAs have no tabs (a new window leaves the app),
    // so there we keep asking before navigating away.
    const canOpenNewTab = !isAndroidApp && !isIOSNative() && !isPWA();
    if (isDirty && canOpenNewTab) {
      window.open(scheduledPostsUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!(await confirmDiscardIfDirty())) {
      return;
    }

    const navigation = navigateAway(scheduledPostsUrl);
    onRequestClose?.();
    await navigation;
  }, [
    confirmDiscardIfDirty,
    isAndroidApp,
    isDirty,
    navigateAway,
    onRequestClose,
  ]);

  useEffect(() => {
    logEvent({
      event_name: LogEvent.OpenSmartComposer,
      extra: JSON.stringify({ kind, hasInitialUrl: !!initialUrl }),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onKindChange = useCallback(
    (next: ComposerKind) => {
      hasUserChangedKind.current = true;
      setKind((prev) => {
        if (prev !== next) {
          logEvent({
            event_name: LogEvent.SwitchComposerKind,
            extra: JSON.stringify({ from: prev, to: next }),
          });
        }
        return next;
      });
    },
    [logEvent],
  );

  const onCoverChange = useCallback(
    (next: TextFormCover | null) => {
      setCover((prev) => {
        if (next && !prev) {
          logEvent({ event_name: LogEvent.AddComposerCover });
        } else if (!next && prev) {
          logEvent({ event_name: LogEvent.RemoveComposerCover });
        }
        return next;
      });
    },
    [logEvent],
  );

  const onToggleExpand = useCallback(() => {
    setIsExpanded((prev) => {
      logEvent({
        event_name: LogEvent.ToggleComposerExpand,
        extra: JSON.stringify({ expanded: !prev }),
      });
      return !prev;
    });
  }, [logEvent]);

  const onMarkdownModeChange = useCallback(
    (next: boolean) => {
      setIsMarkdownMode((prev) => {
        if (prev !== next) {
          logEvent({
            event_name: LogEvent.ToggleComposerMarkdown,
            extra: JSON.stringify({ markdown: next }),
          });
        }
        return next;
      });
    },
    [logEvent],
  );

  const { audiences, selectedIds, selected, setSelectedIds, userAudienceId } =
    useComposerAudience(
      initialSquadHandle,
      initialSquadId ?? editPost?.source?.id,
    );
  // An edit must target the post's own source — the audience list only holds
  // currently postable squads, and its fallback would silently retarget. The
  // cast mirrors generateUserSourceAsSquad: non-squad sources are deliberately
  // handled as squads here.
  const editSource = editPost
    ? (audiences.find((audience) => audience.id === editPost.source?.id) ??
      (editPost.source as Squad | undefined))
    : undefined;
  const primary = editSource ?? selected[0];
  const isMulti = !editPost && selected.length > 1;

  const schedule = useSchedulePost();
  const trackFirstPost = useTrackCompanyPageFirstPost();
  // Scheduling: single-source, non-moderated create only.
  const canSchedule =
    !isEditing && !isMulti && !!primary && !moderationRequired(primary);

  const {
    handleSubmit,
    isSubmitDisabled,
    isInFlight,
    preview,
    isLoadingPreview,
    fetchPreview,
  } = useComposerSubmit({
    kind,
    text,
    link,
    poll,
    cover,
    primary,
    selectedIds,
    isMulti,
    initialPreview: editShare?.sharedPost ?? initialPreview,
    editPostId: editPost?.id,
    resolveScheduledAt: canSchedule ? schedule.resolveScheduledAt : undefined,
    navigate: navigateAway,
    onComplete: () => {
      if (editPost?.id) {
        queryClient.invalidateQueries({
          queryKey: getPostByIdKey(editPost.id),
        });
      }
      // A scheduled post counts once it goes live, on the server
      if (!editPost?.id && !(canSchedule && schedule.isScheduled)) {
        trackFirstPost(selected);
      }
      onPosted?.();
      onSubmitted();
      onRequestClose?.();
    },
  });

  const showSpamWarning =
    selected.filter((audience) => !isUserAudience(audience)).length > 1;
  let submitLabel: string;
  if (isEditing) {
    submitLabel = isPhone ? 'Save' : 'Save changes';
  } else if (canSchedule && schedule.isScheduled) {
    submitLabel = 'Schedule post';
  } else {
    submitLabel = 'Post';
  }

  const kindPickerNode = isEditing ? null : (
    <KindModePicker
      value={kind}
      onChange={onKindChange}
      disabled={isInFlight}
    />
  );

  const isCoverUploading = !!cover?.isUploading;
  const isSubmitBlocked =
    isSubmitDisabled || isCoverUploading || (isEditing && !isDirty);

  const onFormSubmit = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      if (isSubmitBlocked) {
        event.preventDefault();
        return;
      }

      logEvent({
        event_name: LogEvent.SubmitSmartComposer,
        extra: JSON.stringify({ kind, audiences: selectedIds.length }),
      });
      try {
        await handleSubmit(event);
      } catch (error) {
        logEvent({
          event_name: LogEvent.SubmitSmartComposerError,
          extra: JSON.stringify({
            kind,
            audiences: selectedIds.length,
            error: getSubmitErrorReason(error),
            cover_size: cover?.file?.size,
            cover_type: cover?.file?.type,
          }),
        });
      }
    },
    [cover, handleSubmit, isSubmitBlocked, kind, logEvent, selectedIds.length],
  );

  const squareClassName = isLaptop
    ? undefined
    : 'shell-material !size-[2.375rem] !rounded-14 !p-0';
  const scheduleButtonNode = canSchedule ? (
    <SchedulePostButton
      isScheduled={schedule.isScheduled}
      scheduledStart={schedule.scheduledStart}
      timezone={schedule.timezone}
      error={schedule.error}
      disabled={isInFlight}
      onScheduledStartChange={schedule.setScheduledStart}
      onSeedDefault={schedule.seedDefault}
      onConfirm={schedule.confirmSchedule}
      onClear={schedule.clearSchedule}
      className={isLaptop ? undefined : squareClassName}
    />
  ) : null;
  const postButtonNode = (
    <Button
      form="smart_composer"
      type="submit"
      variant={ButtonVariant.Primary}
      size={ButtonSize.Small}
      disabled={isSubmitBlocked}
      loading={isInFlight || isCoverUploading}
      className="px-5"
    >
      {submitLabel}
    </Button>
  );
  const scheduleInHeader = !isLaptop;
  const primaryActionsNode = (
    <div className="flex items-center gap-2">
      {!scheduleInHeader && scheduleButtonNode}
      {postButtonNode}
    </div>
  );
  const notificationToggleNode = shouldShowCta ? (
    <Switch
      data-testid="push_notification-switch"
      inputId="smart_composer-push_notification-switch"
      name="push_notification"
      labelClassName="flex-1 font-normal"
      className="min-w-0 flex-1 py-1"
      compact={false}
      checked={isEnabled}
      onToggle={onToggle}
    >
      Receive updates whenever your Squad members engage with your post
    </Switch>
  ) : null;

  const formContent = (
    <form
      id="smart_composer"
      onSubmit={onFormSubmit}
      className={classNames(
        'flex h-full min-h-0 w-full flex-col',
        isExpanded && 'mx-auto max-w-[58rem]',
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-2 px-5 pb-2 pt-5">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {user && (
            <ProfilePicture
              user={user}
              size={ProfileImageSize.Medium}
              nativeLazyLoading
            />
          )}
          <AudienceChip
            audiences={audiences}
            selectedIds={selectedIds}
            onChange={setSelectedIds}
            userAudienceId={userAudienceId}
            disabled={isInFlight || isEditing}
          />
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ScheduledPostsNavButton
            onClick={handleViewScheduled}
            disabled={isInFlight}
            className={squareClassName}
            showLabel={isLaptop}
          />
          {scheduleInHeader && scheduleButtonNode}
          {kind === 'text' && (
            <Tooltip
              content={
                isMarkdownMode ? 'Switch to rich text' : 'Switch to Markdown'
              }
            >
              <Button
                type="button"
                size={ButtonSize.Small}
                variant={ButtonVariant.Tertiary}
                icon={<MarkdownIcon secondary={isMarkdownMode} />}
                className={squareClassName}
                pressed={isMarkdownMode}
                onClick={() => textFormRef.current?.toggleMarkdownMode()}
                aria-label={
                  isMarkdownMode ? 'Switch to rich text' : 'Switch to Markdown'
                }
                aria-pressed={isMarkdownMode}
              />
            </Tooltip>
          )}
          {isLaptop && (
            <Tooltip
              content={isExpanded ? 'Collapse composer' : 'Expand composer'}
            >
              <Button
                type="button"
                size={ButtonSize.Small}
                variant={ButtonVariant.Tertiary}
                icon={
                  isExpanded ? (
                    <MinimizeIcon size={IconSize.Size16} />
                  ) : (
                    <MaximizeIcon size={IconSize.Size16} />
                  )
                }
                onClick={onToggleExpand}
                aria-label={
                  isExpanded ? 'Collapse composer' : 'Expand composer'
                }
                aria-pressed={isExpanded}
              />
            </Tooltip>
          )}
          <CloseButton
            type="button"
            size={ButtonSize.Small}
            className={squareClassName}
            onClick={(event) => {
              handleClose(event);
            }}
            aria-label="Close composer"
          />
        </div>
      </div>
      {showSpamWarning && (
        <div className="flex w-full shrink-0 items-center gap-2 bg-status-warning/[0.1] px-5 py-1.5 text-text-secondary typo-caption2">
          <InfoIcon
            size={IconSize.Size16}
            secondary
            className="shrink-0 text-status-warning"
          />
          <span>{labels.postCreation.warnings.spammyPosts}</span>
        </div>
      )}
      {kind !== 'poll' && <AiWrittenWarning />}
      {kind === 'text' && (
        <>
          <TextForm
            ref={textFormRef}
            value={text}
            onChange={setText}
            sourceId={primary?.id}
            cover={cover}
            onCoverChange={onCoverChange}
            toolbarLeading={kindPickerNode}
            stackToolbarLeading={!isLaptop}
            toolbarRightActions={primaryActionsNode}
            onMarkdownModeChange={onMarkdownModeChange}
          />
          {notificationToggleNode && (
            <div className="-mt-2 flex min-w-0 shrink-0 px-5 pb-[max(env(safe-area-inset-bottom,0px),1.25rem)]">
              {notificationToggleNode}
            </div>
          )}
        </>
      )}
      {(kind === 'link' || kind === 'poll') && (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 pb-3 pt-2">
          {kind === 'link' && (
            <LinkForm
              value={link}
              onChange={setLink}
              preview={preview}
              isLoadingPreview={isLoadingPreview}
              fetchPreview={fetchPreview}
              onDismissPreview={() =>
                logEvent({ event_name: LogEvent.DismissComposerPreview })
              }
              initialUrl={initialUrl ? link.url : undefined}
              isUrlLocked={!!editShare}
            />
          )}
          {kind === 'poll' && <PollForm value={poll} onChange={setPoll} />}
        </div>
      )}
      {kind !== 'text' && (
        <div className="flex shrink-0 flex-col gap-3 px-5 pb-[max(env(safe-area-inset-bottom,0px),1.25rem)] pt-4">
          <div className="flex items-center justify-between gap-3">
            {kindPickerNode}
            <span className="ml-auto flex items-center">
              {primaryActionsNode}
            </span>
          </div>
          {notificationToggleNode}
        </div>
      )}
    </form>
  );

  if (!isLaptop) {
    return (
      <Drawer
        isOpen
        isFullScreen
        aria-label={isEditing ? 'Edit post' : 'New post'}
        // Transformed ancestors (the Share modal's drawer) trap position: fixed
        appendOnRoot
        position={DrawerPosition.Bottom}
        onClose={() => {
          handleClose();
        }}
        onAfterClose={props.onAfterClose}
        className={{ wrapper: 'flex flex-col !overflow-hidden !p-0' }}
      >
        {formContent}
      </Drawer>
    );
  }

  return (
    <Modal
      kind={ModalKind.FlexibleTop}
      contentLabel={isEditing ? 'Edit post' : 'New post'}
      size={isExpanded ? ModalSize.XLarge : ModalSize.Medium}
      onRequestClose={handleClose}
      overlayClassName={isExpanded ? '!pt-0' : 'tablet:!pt-16 laptop:!pt-12'}
      className={classNames(
        'flex flex-col overflow-hidden',
        isExpanded
          ? '!mb-0 !mt-0 !h-[100vh] !max-h-[100vh] !w-[100vw] !max-w-[100vw] !rounded-none'
          : '!min-h-[min(30.5rem,calc(100vh-6rem))] !max-w-[48.75rem] tablet:!max-h-[calc(100vh-7rem)] tablet:w-[48.75rem] laptop:!max-h-[calc(100vh-6rem)]',
      )}
      {...props}
    >
      {formContent}
    </Modal>
  );
}

export default SmartComposerModal;
