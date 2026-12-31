import type { ReactElement } from 'react';
import React, { useState } from 'react';
import {
  Button,
  ButtonIconPosition,
  ButtonSize,
  ButtonVariant,
} from '../../components/buttons/Button';
import { AdMeasurement } from '../../components/cards/ad/common/AdMeasurement';
import { AdPixel } from '../../components/cards/ad/common/AdPixel';
import { AdViewability } from '../../components/cards/ad/common/AdViewability';
import { RemoveAd } from '../../components/cards/ad/common/RemoveAd';
import { OpenLinkIcon } from '../../components/icons/OpenLink';
import Link from '../../components/utilities/Link';
import type { ViewabilityData } from '../monetization/viewability';
import { useAdClickUrl } from '../monetization/useAdClickUrl';
import { usePlusSubscription } from '../../hooks/usePlusSubscription';
import { combinedClicks } from '../../lib/click';
import { anchorSponsoredRel } from '../../lib/strings';
import type { FilmAd } from './types';

/** Counts what an advertiser pays for, only the first time an ad plays. */
export const AdTracking = ({
  ad: { ad },
  isFirstTime,
  onViewable,
}: {
  ad: FilmAd;
  isFirstTime: boolean;
  onViewable: (data: ViewabilityData) => void;
}): ReactElement | null => {
  const [isCounted] = useState(isFirstTime);

  return isCounted ? (
    <>
      <AdPixel ad={ad} />
      <AdMeasurement ad={ad} />
      <AdViewability ad={ad} onViewable={onViewable} />
    </>
  ) : null;
};

export const AdButtons = ({
  ad: { ad, action, path },
  onClickAd,
  onSkip,
}: {
  ad: FilmAd;
  onClickAd: () => void;
  onSkip: () => void;
}): ReactElement => {
  const { isPlus } = usePlusSubscription();
  const clickUrl = useAdClickUrl(ad);
  const main = (
    <Button
      tag="a"
      data-ad-click
      variant={ButtonVariant.Primary}
      size={ButtonSize.Large}
      className="min-w-0 flex-1 shrink tablet:min-w-40 tablet:flex-none"
      {...(path
        ? { href: path }
        : {
            href: clickUrl,
            target: '_blank',
            rel: anchorSponsoredRel,
            icon: <OpenLinkIcon />,
            iconPosition: ButtonIconPosition.Right,
          })}
      {...combinedClicks(onClickAd)}
    >
      <span className="min-w-0 shrink truncate">{action}</span>
    </Button>
  );

  return (
    <>
      {path ? (
        <Link href={path} passHref>
          {main}
        </Link>
      ) : (
        main
      )}
      <Button
        variant={ButtonVariant.Float}
        size={ButtonSize.Large}
        onClick={onSkip}
      >
        Skip
      </Button>
      {!isPlus && (
        <RemoveAd
          variant={ButtonVariant.Tertiary}
          size={ButtonSize.Large}
          className="!ml-0 hidden !font-normal tablet:flex"
        />
      )}
    </>
  );
};
