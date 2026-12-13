import type { ReactElement } from 'react';
import React, { useCallback, useEffect } from 'react';
import classNames from 'classnames';
import { TruncateText } from '../utilities';
import AdLink from '../cards/ad/common/AdLink';
import { adLogEvent } from '../../lib/feed';
import { useLogContext } from '../../contexts/LogContext';
import { ProfileImageSize, ProfilePicture } from '../ProfilePicture';
import PlaceholderCommentList from './PlaceholderCommentList';
import { generateQueryKey, RequestKey, StaleTime } from '../../lib/query';
import { useAuthContext } from '../../contexts/AuthContext';
import { cloudinaryPostImageCoverPlaceholder } from '../../lib/image';
import { AdPixel } from '../cards/ad/common/AdPixel';
import { AdSlot } from '../cards/ad/common/AdSlot';
import { AdViewability } from '../cards/ad/common/AdViewability';
import type { ViewabilityData } from '../../features/monetization/viewability';
import { viewabilityLogExtra } from '../../features/monetization/viewability';
import { AdActions, AdPlacement, shouldSkipSourceAds } from '../../lib/ads';
import type { Post } from '../../graphql/posts';
import { usePlusSubscription } from '../../hooks/usePlusSubscription';
import Link from '../utilities/Link';
import { plusUrl } from '../../lib/constants';
import { useAdQuery } from '../../features/monetization/useAdQuery';
import { ImpressionStatus } from '../../hooks/feed/useLogImpression';
import { useScrambler } from '../../hooks/useScrambler';
import { LogEvent, TargetId } from '../../lib/log';
import { AdvertiseLink } from '../cards/ad/common/AdvertiseLink';
import { getAdFaviconImageLink } from '../cards/ad/common/getAdFaviconImageLink';
import { Image } from '../image/Image';

interface AdAsCommentProps {
  postId: string;
  /** The post's source; an ad-free squad gets no ad and no ad request. */
  source: Post['source'];
  /** No top margin, for hosts that space their children. */
  isCompact?: boolean;
}
export const AdAsComment = ({
  postId,
  source: postSource,
  isCompact = false,
}: AdAsCommentProps): ReactElement => {
  const { logEvent } = useLogContext();
  const { user } = useAuthContext();
  const { isPlus, logSubscriptionEvent } = usePlusSubscription();
  const isAdFree = shouldSkipSourceAds(postSource);

  const {
    data: ad,
    isFetching,
    isRefetching,
  } = useAdQuery({
    placement: AdPlacement.PostComment,
    queryKey: generateQueryKey(RequestKey.Ads, user, postId),
    enabled: !isAdFree,
    staleTime: StaleTime.OneHour,
    refreshOnPageView: true,
  });

  const onAdAction = useCallback(
    (action: AdActions, extra?: Record<string, unknown>) => {
      if (!ad) {
        return;
      }
      logEvent(
        adLogEvent(action, ad, {
          extra: {
            origin: 'post page',
            ...extra,
          },
        }),
      );
    },
    [logEvent, ad],
  );

  const onViewable = useCallback(
    (data: ViewabilityData) =>
      onAdAction(AdActions.Viewable, viewabilityLogExtra(data)),
    [onAdAction],
  );

  const promotedText = useScrambler(!ad ? undefined : 'Promoted');

  useEffect(() => {
    if (!ad || ad?.impressionStatus === ImpressionStatus.LOGGED) {
      return;
    }

    onAdAction(AdActions.Impression);
    ad.impressionStatus = ImpressionStatus.LOGGED;
  }, [ad, onAdAction]);

  if (isFetching && !isRefetching) {
    return (
      <div
        className={classNames(
          'min-h-48 rounded-16 border border-border-subtlest-tertiary p-4',
          !isCompact && 'mt-6',
        )}
      >
        <PlaceholderCommentList placeholderAmount={1} className="!mt-0" />
      </div>
    );
  }

  if (isAdFree || !ad) {
    return <></>;
  }

  const { providerId, source, description, tagLine } = ad;
  // Direct ads send no `company`; `source` is the advertiser's name.
  const advertiserName = ad.company?.trim() || source;
  // `image` is the creative's banner, not a logo: prefer the company logo, then
  // the advertiser's site icon, and only use the banner for ads with neither.
  const avatar =
    ad.companyLogo || ad.adDomain
      ? getAdFaviconImageLink({ ad, adImprovementsV3: true, size: 40 })
      : ad.image;

  // The headline is the tagline when there is one, otherwise the description.
  const headline = tagLine || description;
  const body = tagLine ? description : undefined;
  // Show the creative's banner as a thumbnail, unless it is already the avatar.
  const thumbnail = ad.image && ad.image !== avatar ? ad.image : undefined;

  return (
    <AdSlot ad={ad}>
      {(slotProps) => (
        <div
          {...slotProps}
          className={classNames(
            'relative flex flex-col gap-3 rounded-16 border border-border-subtlest-tertiary p-4 hover:bg-surface-hover focus:outline tablet:flex-row tablet:gap-4',
            !isCompact && 'mt-6',
          )}
        >
          <AdLink ad={ad} onLinkClick={() => onAdAction(AdActions.Click)} />
          {thumbnail && (
            <Image
              src={thumbnail}
              alt={headline}
              loading="lazy"
              className="aspect-video w-full rounded-12 object-cover tablet:order-last tablet:w-56 tablet:shrink-0 tablet:self-start"
            />
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex items-center">
              <ProfilePicture
                nativeLazyLoading
                className="!inline-block"
                size={ProfileImageSize.Large}
                user={{ id: providerId, username: source, image: avatar }}
                fallbackSrc={cloudinaryPostImageCoverPlaceholder}
                style={{ backgroundColor: ad?.backgroundColor }}
              />
              <div className="ml-3 min-w-0">
                <TruncateText className="commentAuthor flex w-fit font-bold text-text-primary typo-callout">
                  {advertiserName}
                </TruncateText>
                <TruncateText className="text-text-quaternary typo-footnote">
                  {promotedText}
                </TruncateText>
              </div>
            </div>
            {headline && (
              <p className="font-bold text-text-primary typo-title3">
                {headline}
              </p>
            )}
            {body && <p className="text-text-tertiary typo-callout">{body}</p>}
            <div className="mt-auto flex items-center gap-1 pt-1 text-text-quaternary typo-caption2">
              <AdvertiseLink
                targetId={TargetId.AdComment}
                className="relative z-1 w-fit whitespace-nowrap typo-caption2 hover:underline"
              />
              {!isPlus && (
                <>
                  <span aria-hidden>·</span>
                  <Link passHref href={plusUrl}>
                    <a
                      href={plusUrl}
                      className="relative z-1 whitespace-nowrap hover:underline"
                      onClick={() =>
                        logSubscriptionEvent({
                          event_name: LogEvent.UpgradeSubscription,
                          target_id: TargetId.Ads,
                        })
                      }
                    >
                      Remove ad
                    </a>
                  </Link>
                </>
              )}
            </div>
          </div>
          <AdPixel ad={ad} />
          <AdViewability ad={ad} onViewable={onViewable} />
        </div>
      )}
    </AdSlot>
  );
};
