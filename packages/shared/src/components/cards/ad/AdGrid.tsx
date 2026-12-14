import type { ReactElement } from 'react';
import React, { forwardRef } from 'react';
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
import type { InViewRef } from '../../../hooks/feed/useFeedAdRefresh';
import { useFeedAdRefresh } from '../../../hooks/feed/useFeedAdRefresh';
import { Button } from '../../buttons/Button';
import { ButtonSize, ButtonVariant } from '../../buttons/common';
import { AdFavicon } from './common/AdFavicon';
import PostTags from '../common/PostTags';
import { useFeature } from '../../GrowthBookProvider';
import { adImprovementsV3Feature } from '../../../lib/featureManagement';
import { TargetId } from '../../../lib/log';
import { AdvertiseLink } from './common/AdvertiseLink';
import { useAdLabel } from '../../../features/monetization/useAdLabel';
import { anchorSponsoredRel } from '../../../lib/strings';
import { gridCoverImageSizes } from '../../../lib/image';

export type AdGridProps = AdCardProps;

export const AdGrid = forwardRef<HTMLElement, AdGridProps>(function AdGrid(
  { ad, onLinkClick, onViewable, domProps, index, feedIndex },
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
  );
  const onAdLinkClick = (clickedAd: Ad) => {
    onAdClick();
    return onLinkClick?.(clickedAd);
  };
  const matchingTags = ad?.matchingTags ?? [];
  const clickUrl = useAdClickUrl(ad);

  return (
    <AdSlot ad={ad}>
      {(slotProps) => (
        <Card {...domProps} {...slotProps} data-testid="adItem" ref={ref}>
          <AdLink ad={ad} onLinkClick={onAdLinkClick} />
          <AdFavicon ad={ad} className="mx-4" />
          <CardTextContainer className="flex-1">
            <CardTitle className="typo-title3">{ad.description}</CardTitle>
            <CardSpace />
            {adImprovementsV3 && matchingTags.length > 0 ? (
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
          <AdImage
            className="mx-1 mb-0"
            ad={ad}
            sizes={gridCoverImageSizes}
            ImageComponent={CardImage}
          />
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
