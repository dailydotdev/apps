import type { ReactElement } from 'react';
import React, { forwardRef } from 'react';
import {
  CardContainer,
  CardContent,
  CardHeader,
  CardTitle,
} from '../common/list/ListCard';
import { Image } from '../../image/Image';
import classed from '../../../lib/classed';
import FeedItemContainer from '../common/list/FeedItemContainer';
import type { AdCardProps } from './common/common';
import { getAdvertiserName } from './common/common';
import { AdImage } from './common/AdImage';
import { AdPixel } from './common/AdPixel';
import { AdMeasurement } from './common/AdMeasurement';
import { AdSlot } from './common/AdSlot';
import { AdViewability } from './common/AdViewability';
import { useAdClickUrl } from '../../../features/monetization/useAdClickUrl';
import type { Ad } from '../../../graphql/posts';
import { combinedClicks } from '../../../lib/click';

import { RemoveAd } from './common/RemoveAd';
import { usePlusSubscription } from '../../../hooks/usePlusSubscription';
import type { InViewRef } from '../../../hooks/feed/useFeedAdRefresh';
import { useFeedAdRefresh } from '../../../hooks/feed/useFeedAdRefresh';
import { Button } from '../../buttons/Button';
import { ButtonSize, ButtonVariant } from '../../buttons/common';
import { AdFavicon } from './common/AdFavicon';
import PostTags from '../common/PostTags';
import { useFeature } from '../../GrowthBookProvider';
import {
  adImprovementsV3Feature,
  featureAdListNativeHeader,
} from '../../../lib/featureManagement';
import { useConditionalFeature } from '../../../hooks/useConditionalFeature';
import { TargetId } from '../../../lib/log';
import { AdvertiseLink } from './common/AdvertiseLink';
import { useAdLabel } from '../../../features/monetization/useAdLabel';
import AdAttribution from './common/AdAttribution';
import { ProfileImageSize } from '../../ProfilePicture';
import { useViewSize, ViewSize } from '../../../hooks';
import { anchorSponsoredRel } from '../../../lib/strings';
import { listCoverImageSizes } from '../../../lib/image';

// The post cover's box (`CardCoverList`).
const AdCardImage = classed(
  Image,
  'rounded-12 h-40 object-cover w-full mobileXL:w-60',
);

const getLinkProps = ({
  ad,
  href,
  onLinkClick,
}: {
  ad: Ad;
  href: string;
  onLinkClick: (ad: Ad) => unknown;
}) => {
  return {
    href,
    'data-ad-click': true,
    target: '_blank',
    rel: anchorSponsoredRel,
    title: ad.description,
    ...combinedClicks(() => onLinkClick?.(ad)),
  };
};

export const AdList = forwardRef<HTMLElement, AdCardProps>(function AdCard(
  { ad, onLinkClick, onViewable, domProps, index, feedIndex },
  forwardedRef,
): ReactElement {
  const { isPlus } = usePlusSubscription();
  const adImprovementsV3 = useFeature(adImprovementsV3Feature);
  const { hideAdvertiser, showAdvertiseLink } = useAdLabel();
  const { value: isNativeHeader } = useConditionalFeature({
    feature: featureAdListNativeHeader,
    shouldEvaluate: !hideAdvertiser,
  });
  const advertiserName = getAdvertiserName(ad);
  const showAdvertiserName =
    isNativeHeader && !hideAdvertiser && !!advertiserName;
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
  const isStacked = useViewSize(ViewSize.MobileL);

  const footer = (
    <div className="relative z-1 mt-4 flex items-center tablet:mt-0">
      {!!ad.callToAction && (
        <Button
          tag="a"
          href={clickUrl}
          data-ad-click
          target="_blank"
          rel={anchorSponsoredRel}
          variant={ButtonVariant.Primary}
          size={ButtonSize.Small}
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
      <div className="ml-auto">
        {!isPlus && (
          <RemoveAd
            variant={ButtonVariant.Tertiary}
            size={ButtonSize.Small}
            className="!font-normal typo-footnote"
          />
        )}
      </div>
    </div>
  );

  return (
    <AdSlot ad={ad}>
      {(slotProps) => (
        <FeedItemContainer
          domProps={{ ...domProps, ...slotProps }}
          ref={ref}
          data-testid="adItem"
          linkProps={getLinkProps({
            ad,
            href: clickUrl,
            onLinkClick: onAdLinkClick,
          })}
        >
          <CardContainer>
            <CardHeader>
              <AdFavicon
                ad={ad}
                size={ProfileImageSize.Large}
                className="!m-0 !h-auto shrink-0"
              />
              {showAdvertiserName ? (
                <div className="ml-4 mr-2 grid min-w-0 flex-1 items-center">
                  <div className="truncate font-bold typo-footnote">
                    {advertiserName}
                  </div>
                  <AdAttribution
                    ad={ad}
                    isAdvertiserNamed
                    className={{ main: 'relative w-fit max-w-full truncate' }}
                  />
                </div>
              ) : (
                <AdAttribution
                  ad={ad}
                  className={{ main: 'relative ml-4 mr-2 min-w-0 truncate' }}
                />
              )}
            </CardHeader>
            <CardContent>
              <div className="mr-4 flex flex-1 flex-col">
                <CardTitle>{ad.description}</CardTitle>
                {adImprovementsV3 && matchingTags.length > 0 ? (
                  <div className="flex items-center">
                    <PostTags post={{ tags: matchingTags.slice(0, 6) }} />
                  </div>
                ) : null}
                <div className="hidden flex-1 tablet:flex" />
                {!isStacked && footer}
              </div>
              <AdImage
                ad={ad}
                ImageComponent={AdCardImage}
                className="mb-0 mt-4 mobileXL:self-start"
                sizes={listCoverImageSizes}
              />
            </CardContent>
          </CardContainer>
          {isStacked && footer}
          <AdPixel ad={ad} />
          <AdMeasurement ad={ad} />
          <AdViewability
            ad={ad}
            onViewable={(data) => onViewable?.(ad, data)}
          />
        </FeedItemContainer>
      )}
    </AdSlot>
  );
});
