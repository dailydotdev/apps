import type { ReactElement } from 'react';
import React, { forwardRef } from 'react';
import classNames from 'classnames';

import {
  Card,
  CardImage,
  CardSpace,
  CardTextContainer,
  CardTitle,
} from '../common/Card';
import AdLink from './common/AdLink';
import { combinedClicks } from '../../../lib/click';
import AdAttribution, { adAttributionSpacing } from './common/AdAttribution';
import { AdImage } from './common/AdImage';
import { AdPixel } from './common/AdPixel';
import { AdMeasurement } from './common/AdMeasurement';
import { AdSlot } from './common/AdSlot';
import { AdViewability } from './common/AdViewability';
import { useAdClickUrl } from '../../../features/monetization/useAdClickUrl';
import type { AdCardProps } from './common/common';
import type { Ad } from '../../../graphql/posts';
import { RemoveAd } from './common/RemoveAd';
import { usePlusSubscription } from '../../../hooks/usePlusSubscription';
import type { InViewRef } from '../../../hooks/feed/useAutoRotatingAds';
import { useFeedAdRefresh } from '../../../hooks/feed/useFeedAdRefresh';
import { Button } from '../../buttons/Button';
import { ButtonSize, ButtonVariant } from '../../buttons/common';
import { AdFavicon } from './common/AdFavicon';
import { AdCompactMenu } from './common/AdCompactMenu';
import PostTags from '../common/PostTags';
import { useFeature } from '../../GrowthBookProvider';
import {
  adImprovementsV3Feature,
  featureGridCardTldr,
} from '../../../lib/featureManagement';
import { useConditionalFeature } from '../../../hooks/useConditionalFeature';
import { gridCardTldrCoverClassName } from '../common/GridCardTldr';
import { TargetId } from '../../../lib/log';
import { AdvertiseLink } from './common/AdvertiseLink';
import { useAdLabel } from '../../../features/monetization/useAdLabel';
import { anchorSponsoredRel } from '../../../lib/strings';
import classed from '../../../lib/classed';
import { Image } from '../../image/Image';
import { gridCoverImageSizes } from '../../../lib/image';

// Next to posts showing their TLDR, the creative takes their shorter cover.
const TldrCardImage = classed(CardImage, gridCardTldrCoverClassName);

// The creative fills whatever height the compact card leaves it.
const CompactCardImage = classed(
  Image,
  'absolute inset-0 size-full rounded-12 object-cover',
);

export type AdGridProps = AdCardProps & {
  /**
   * For a slot shorter than a feed card: the creative takes the height the
   * copy leaves, and the call to action and the advertiser and remove links
   * move under the options menu a post card has in its header.
   */
  isCompact?: boolean;
  /**
   * For a slot of fixed height, like the feed widget rail: the creative gives
   * up height when the copy runs long, so a three-line title with tags never
   * pushes the actions out of the card.
   */
  isFitted?: boolean;
};

export const AdGrid = forwardRef<HTMLElement, AdGridProps>(function AdGrid(
  {
    ad,
    onLinkClick,
    onViewable,
    domProps,
    index,
    feedIndex,
    disableRotation,
    rotationTarget,
    isCompact,
    isFitted,
  },
  forwardedRef,
): ReactElement {
  const { isPlus } = usePlusSubscription();
  const adImprovementsV3 = useFeature(adImprovementsV3Feature);
  const { showAdvertiseLink } = useAdLabel();
  const { ref, onAdClick } = useFeedAdRefresh(
    ad,
    index,
    feedIndex,
    forwardedRef as InViewRef,
    disableRotation,
    rotationTarget,
  );
  const onAdLinkClick = (clickedAd: Ad) => {
    onAdClick();
    return onLinkClick?.(clickedAd);
  };
  const matchingTags = ad?.matchingTags ?? [];
  const { value: isTldrArm } = useConditionalFeature({
    feature: featureGridCardTldr,
    shouldEvaluate: !isCompact && !isFitted,
  });
  const clickUrl = useAdClickUrl(ad);

  return (
    <AdSlot ad={ad}>
      {(slotProps) => (
        <Card
          {...domProps}
          {...slotProps}
          {...((isCompact || isFitted) && {
            className: classNames(
              domProps?.className,
              'min-h-0',
              isCompact && 'group',
            ),
          })}
          data-testid="adItem"
          ref={ref}
        >
          <AdLink ad={ad} onLinkClick={onAdLinkClick} />
          <AdFavicon ad={ad} className="mx-4">
            {isCompact && <AdCompactMenu ad={ad} onLinkClick={onAdLinkClick} />}
          </AdFavicon>
          <CardTextContainer className={isCompact ? undefined : 'flex-1'}>
            <CardTitle
              className="typo-title3"
              lineClamp={isCompact ? 'line-clamp-2' : undefined}
            >
              {ad.description}
            </CardTitle>
            {!isCompact && <CardSpace />}
            {!isCompact && adImprovementsV3 && matchingTags.length > 0 ? (
              <PostTags
                post={{ tags: matchingTags.slice(0, 6) }}
                className="!items-end"
              />
            ) : null}
            <AdAttribution
              ad={ad}
              className={{ main: `${adAttributionSpacing} font-normal` }}
            />
          </CardTextContainer>
          {isCompact && (
            <AdImage
              className="mx-1 mb-1 min-h-20 flex-1"
              ad={ad}
              sizes={gridCoverImageSizes}
              ImageComponent={CompactCardImage}
            />
          )}
          {isFitted && !isCompact && (
            // The feed's creative height, given back when the copy runs long.
            <AdImage
              className="mx-1 mb-0 h-40 min-h-20 shrink"
              ad={ad}
              sizes={gridCoverImageSizes}
              ImageComponent={CompactCardImage}
            />
          )}
          {!isCompact && !isFitted && (
            <AdImage
              className="mx-1 mb-0"
              ad={ad}
              sizes={gridCoverImageSizes}
              ImageComponent={isTldrArm ? TldrCardImage : CardImage}
            />
          )}
          {!isCompact && (
            <CardTextContainer className="!mx-1 my-1">
              <div className="flex items-center">
                {!!ad.callToAction && (
                  <Button
                    tag="a"
                    href={clickUrl}
                    data-ad-click
                    target="_blank"
                    rel={anchorSponsoredRel}
                    variant={ButtonVariant.Primary}
                    size={ButtonSize.Small}
                    className="z-1"
                    {...combinedClicks(() => onAdLinkClick(ad))}
                  >
                    {ad.callToAction}
                  </Button>
                )}
                {showAdvertiseLink && (
                  <AdvertiseLink
                    targetId={TargetId.AdCard}
                    buttonStyle
                    size={ButtonSize.Small}
                  />
                )}
                <div className="ml-auto flex items-center gap-2">
                  {!isPlus && (
                    <RemoveAd
                      variant={ButtonVariant.Tertiary}
                      size={ButtonSize.Small}
                      className="!font-normal typo-footnote"
                    />
                  )}
                </div>
              </div>
            </CardTextContainer>
          )}
          <AdPixel ad={ad} />
          <AdMeasurement ad={ad} />
          <AdViewability
            ad={ad}
            onViewable={(data) => onViewable?.(ad, data)}
          />
        </Card>
      )}
    </AdSlot>
  );
});
