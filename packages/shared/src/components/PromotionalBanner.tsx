import type { ReactElement } from 'react';
import React, { useCallback } from 'react';
import classNames from 'classnames';
import { Button, ButtonSize, ButtonVariant } from './buttons/Button';
import { isTesting } from '../lib/constants';
import type { Banner, BannerTheme } from '../graphql/banner';
import { BannerCustomTheme } from '../graphql/banner';
import { Theme } from './utilities';
import { useBanner } from '../hooks/useBanner';
import CloseButton from './CloseButton';
import { useLogContext } from '../contexts/LogContext';
import { LogEvent, TargetType } from '../lib/log';
import useLogEventOnce from '../hooks/log/useLogEventOnce';

type Ink = 'white' | 'pepper' | 'invert' | 'theme';

const inkClassNames: Record<Ink, string> = {
  white: 'text-white',
  pepper: 'text-raw-pepper-90',
  invert: 'text-surface-invert',
  theme: 'text-text-primary',
};

// `theme`: the app theme's primary. `white`: always the white primary, for
// fills whose text is white in both modes. `inverted`: the opposite theme's
// primary, for the neutral fills that flip with the theme.
type Cta = 'theme' | 'white' | 'inverted';

const ctaClassNames: Record<Cta, string | undefined> = {
  theme: undefined,
  white: 'btn-primary-white',
  inverted: 'btn-primary-inverted',
};

type ThemeStyle = { fill: string; ink: Ink; cta: Cta };

const stylesByTheme: Record<BannerTheme, ThemeStyle> = {
  [BannerCustomTheme.CabbageOnion]: {
    fill: 'from-accent-cabbage-subtler to-accent-onion-subtler bg-gradient-to-r',
    ink: 'invert',
    cta: 'white',
  },
  [BannerCustomTheme.WhitePepper]: {
    fill: 'bg-surface-primary',
    ink: 'invert',
    cta: 'inverted',
  },
  [BannerCustomTheme.CheeseBun]: {
    fill: 'from-accent-cheese-default to-accent-bun-default bg-gradient-to-r',
    ink: 'pepper',
    cta: 'theme',
  },
  [BannerCustomTheme.BunBacon]: {
    fill: 'from-accent-bun-default to-accent-bacon-default bg-gradient-to-r',
    ink: 'pepper',
    cta: 'theme',
  },
  [BannerCustomTheme.BaconCabbage]: {
    fill: 'from-accent-bacon-subtler to-accent-cabbage-subtler bg-gradient-to-r',
    ink: 'invert',
    cta: 'white',
  },
  [BannerCustomTheme.WaterOnion]: {
    fill: 'from-accent-water-subtler to-accent-onion-subtler bg-gradient-to-r',
    ink: 'invert',
    cta: 'white',
  },
  [BannerCustomTheme.AvocadoBlueCheese]: {
    fill: 'from-accent-avocado-default to-accent-blueCheese-default bg-gradient-to-r',
    ink: 'pepper',
    cta: 'theme',
  },
  [BannerCustomTheme.LettuceCheese]: {
    fill: 'from-accent-lettuce-default to-accent-cheese-default bg-gradient-to-r',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.Avocado]: {
    fill: 'bg-accent-avocado-default',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.Bacon]: {
    fill: 'bg-accent-bacon-default',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.BlueCheese]: {
    fill: 'bg-accent-blueCheese-default',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.Bun]: { fill: 'bg-accent-bun-default', ink: 'pepper', cta: 'theme' },
  [Theme.Burger]: {
    fill: 'bg-accent-burger-default',
    ink: 'white',
    cta: 'white',
  },
  [Theme.Cabbage]: {
    fill: 'bg-accent-cabbage-default',
    ink: 'invert',
    cta: 'white',
  },
  [Theme.Cheese]: {
    fill: 'bg-accent-cheese-default',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.Ketchup]: {
    fill: 'bg-accent-ketchup-default',
    ink: 'invert',
    cta: 'white',
  },
  [Theme.Lettuce]: {
    fill: 'bg-accent-lettuce-default',
    ink: 'pepper',
    cta: 'theme',
  },
  [Theme.Onion]: {
    fill: 'bg-accent-onion-default',
    ink: 'white',
    cta: 'white',
  },
  [Theme.Water]: {
    fill: 'bg-accent-water-default',
    ink: 'invert',
    cta: 'white',
  },
  [Theme.Salt]: {
    fill: 'bg-accent-salt-default',
    ink: 'invert',
    cta: 'inverted',
  },
  [Theme.Pepper]: {
    fill: 'bg-accent-pepper-default border border-border-subtlest-tertiary laptop:border-x-0 laptop:border-t-0',
    ink: 'theme',
    cta: 'theme',
  },
  [Theme.Background]: {
    fill: 'bg-background-default border border-border-subtlest-tertiary laptop:border-x-0 laptop:border-t-0',
    ink: 'theme',
    cta: 'theme',
  },
};

export type PromotionalBannerViewProps = {
  banner: Banner;
  onCtaClick?: () => void;
  onDismiss?: () => void;
  className?: string;
};

export function PromotionalBannerView({
  banner,
  onCtaClick,
  onDismiss,
  className,
}: PromotionalBannerViewProps): ReactElement {
  const { fill, ink, cta } =
    stylesByTheme[banner.theme] ??
    stylesByTheme[BannerCustomTheme.CabbageOnion];

  return (
    <div
      className={classNames(
        // Pinned from laptop up, so it has to sit on the header's layer: at z-3
        // it ties with sticky page content (e.g. the post action bar), which
        // comes later in the DOM and paints over it on scroll.
        'relative z-3 mx-4 mt-3 flex items-center rounded-16 py-2.5 pl-4 pr-1.5 typo-footnote tablet:ml-20 laptop:fixed laptop:z-header laptop:m-0 laptop:h-11 laptop:w-full laptop:justify-center laptop:rounded-none laptop:px-14 laptop:py-0',
        fill,
        inkClassNames[ink],
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 shrink flex-wrap items-center gap-2 laptop:contents">
        <p className="min-w-0 flex-1 shrink basis-32 break-words laptop:flex-initial laptop:truncate laptopL:typo-callout">
          <strong className="block typo-callout laptop:mr-1 laptop:inline laptop:typo-footnote laptopL:typo-callout">
            {banner.title}
          </strong>{' '}
          {banner.subtitle}
        </p>
        <Button
          tag="a"
          href={banner.url}
          size={ButtonSize.Small}
          variant={ButtonVariant.Primary}
          className={classNames('max-w-full laptop:ml-4', ctaClassNames[cta])}
          onClick={onCtaClick}
        >
          <span className="min-w-0 shrink truncate">{banner.cta}</span>
        </Button>
      </div>
      <CloseButton
        size={ButtonSize.Small}
        className="btn-on-fill relative ml-1.5 after:absolute after:-inset-1.5 laptop:absolute laptop:inset-y-0 laptop:right-3 laptop:my-auto laptop:after:hidden"
        onClick={onDismiss}
      />
    </div>
  );
}

export default function PromotionalBanner(): ReactElement {
  const { latestBanner: banner, dismiss } = useBanner();
  const { logEvent } = useLogContext();

  useLogEventOnce(
    () => ({
      event_name: LogEvent.Impression,
      target_type: TargetType.PromotionalBanner,
      target_id: banner?.timestamp,
    }),
    { condition: !isTesting && !!banner },
  );

  const onCtaClick = useCallback(() => {
    if (!banner) {
      return;
    }
    logEvent({
      event_name: LogEvent.Click,
      target_type: TargetType.PromotionalBanner,
      target_id: banner.timestamp,
    });
  }, [banner, logEvent]);

  const onDismiss = useCallback(() => {
    if (banner) {
      logEvent({
        event_name: LogEvent.MarketingCtaDismiss,
        target_type: TargetType.PromotionalBanner,
        target_id: banner.timestamp,
      });
    }
    dismiss();
  }, [banner, dismiss, logEvent]);

  if (isTesting) {
    return <></>;
  }

  if (!banner) {
    return <></>;
  }

  return (
    <PromotionalBannerView
      banner={banner}
      onCtaClick={onCtaClick}
      onDismiss={onDismiss}
    />
  );
}
