import type { ReactElement, ReactNode } from 'react';
import React, { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import classNames from 'classnames';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fn } from 'storybook/test';
import { BootDataProvider } from '@dailydotdev/shared/src/contexts/BootProvider';
import { BootApp } from '@dailydotdev/shared/src/lib/boot';
import type { MarketingCta } from '@dailydotdev/shared/src/components/marketing/cta/common';
import { MarketingCtaVariant } from '@dailydotdev/shared/src/components/marketing/cta/common';
import MarketingCtaModal from '@dailydotdev/shared/src/components/marketing/cta/MarketingCtaModal';
import { Button } from '@dailydotdev/shared/src/components/buttons/Button';
import {
  ButtonSize,
  ButtonVariant,
} from '@dailydotdev/shared/src/components/buttons/common';
import { ProfileSection } from '@dailydotdev/shared/src/components/ProfileMenu/ProfileSection';
import { NotifMessage } from '@dailydotdev/shared/src/components/notifications/utils';
import {
  Typography,
  TypographyColor,
  TypographyTag,
  TypographyType,
} from '@dailydotdev/shared/src/components/typography/Typography';
import { IconSize } from '@dailydotdev/shared/src/components/Icon';
import { StarIcon } from '@dailydotdev/shared/src/components/icons/Star';
import { MiniCloseIcon } from '@dailydotdev/shared/src/components/icons/MiniClose';
import { BookmarkIcon } from '@dailydotdev/shared/src/components/icons/Bookmark';
import { UpvoteIcon } from '@dailydotdev/shared/src/components/icons/Upvote';
import { BellIcon } from '@dailydotdev/shared/src/components/icons/Bell';
import { SnapshotIcon } from '@dailydotdev/shared/src/components/icons/Snapshot';
import { ModalClose } from '@dailydotdev/shared/src/components/modals/common/ModalClose';
import { ElementPlaceholder } from '@dailydotdev/shared/src/components/ElementPlaceholder';
import { LazyImage } from '@dailydotdev/shared/src/components/LazyImage';
import { Checkbox } from '@dailydotdev/shared/src/components/fields/Checkbox';
import { Switch } from '@dailydotdev/shared/src/components/fields/Switch';
import { ClickableText } from '@dailydotdev/shared/src/components/buttons/ClickableText';
import {
  cloudinaryStreakFire,
  cloudinaryStreakSplash,
} from '@dailydotdev/shared/src/lib/image';
import { GooglePlayIcon } from '@dailydotdev/shared/src/components/icons/GooglePlay';
import { TerminalIcon } from '@dailydotdev/shared/src/components/icons/Terminal';
import { SignalIcon } from '@dailydotdev/shared/src/components/icons/Signal';
import { MegaphoneIcon } from '@dailydotdev/shared/src/components/icons/Megaphone';
import { DocsIcon } from '@dailydotdev/shared/src/components/icons/Docs';
import { FeedbackIcon } from '@dailydotdev/shared/src/components/icons/Feedback';
import { rateAppTitle } from '@dailydotdev/shared/src/hooks/useRateAppRow';
import LogoIcon from '@dailydotdev/shared/src/svg/LogoIcon';
import defaultUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import { defaultBootData, getBootMock } from '../../mock/boot';
import { Frame } from '../startups-onboarding/frame';

// "Leave a review" popover: what changes on each platform, before and after.
// Before is the production modal with each campaign's stored payload; the
// after surfaces are mock-ups built from production primitives, none of them
// shipped yet.

const noop = (): void => undefined;

const storeLine =
  'Enjoying daily.dev? A quick rating helps other devs find us.';

const Providers = ({ children }: { children: ReactNode }): ReactElement => {
  const [client] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={client}>
      <BootDataProvider
        app={BootApp.Extension}
        deviceId="123"
        getPage={fn()}
        getRedirectUri={fn()}
        version="pwa"
        localBootData={getBootMock({ ...defaultBootData, user: defaultUser })}
      >
        {/* Modal mounts on production's app root. */}
        <div id="__next">{children}</div>
      </BootDataProvider>
    </QueryClientProvider>
  );
};

// The marketing_cta rows campaigns 65, 66 and 70 point at, verbatim. Their
// variant is popover, which BootPopups opens as MarketingCtaModal.
const todayFlags = {
  title: 'Enjoying daily.dev?',
  ctaText: 'Leave a review 💜',
  tagText: '',
  tagColor: 'avocado',
};

const todayCampaigns: { label: string; marketingCta: MarketingCta }[] = [
  {
    label: 'Chrome (65)',
    marketingCta: {
      campaignId: 'extension-review',
      createdAt: new Date('2026-07-01T00:00:00.000Z'),
      variant: MarketingCtaVariant.Popover,
      flags: {
        ...todayFlags,
        description:
          "You're here every day! help other devs find us on Chrome!",
        image:
          'https://media.daily.dev/image/upload/s--JUvMCrf9--/f_auto,q_auto/v1778147978/webapp/daily.dev_Reviews_cover',
        ctaUrl:
          'https://chromewebstore.google.com/detail/dailydev-the-homepage-dev/jlmpjdjjbgclbocgajdjefcidcncaied/reviews',
      },
    },
  },
  {
    label: 'Edge (66)',
    marketingCta: {
      campaignId: 'extension-review-edge',
      createdAt: new Date('2026-07-01T00:00:00.000Z'),
      variant: MarketingCtaVariant.Popover,
      flags: {
        ...todayFlags,
        description: "You're here every day! help other devs find us on Edge!",
        image:
          'https://media.daily.dev/image/upload/s--8lpKAg9d--/f_auto,q_auto/v1779194154/webapp/image_8',
        ctaUrl:
          'https://microsoftedge.microsoft.com/addons/detail/dailydev-the-homepage-/cbdhgldgiancdheindpekpcbkccpjaeb',
      },
    },
  },
  {
    label: 'Android (70)',
    marketingCta: {
      campaignId: 'extension-review-android',
      createdAt: new Date('2026-07-01T00:00:00.000Z'),
      variant: MarketingCtaVariant.Popover,
      flags: {
        ...todayFlags,
        description:
          "You're here every day! help other devs find us on android!",
        image:
          'https://media.daily.dev/image/upload/s--oyLIDRIG--/f_auto,q_auto/v1780662678/public/daily.dev%20Reviews%20cover%20-%20Google%20play',
        ctaUrl:
          'https://play.google.com/store/apps/details?id=dev.daily&showAllReviews=true',
      },
    },
  },
];

// Opened after mount: Modal binds to #__next, which exists once rendered.
const TodayModal = ({
  marketingCta,
  onRequestClose,
}: {
  marketingCta: MarketingCta;
  onRequestClose: () => void;
}): ReactElement | null => {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return null;
  }

  return (
    <MarketingCtaModal
      marketingCta={marketingCta}
      isOpen
      ariaHideApp={false}
      onRequestClose={onRequestClose}
    />
  );
};

type Status = 'shipped' | 'planned' | 'off' | 'open';

const statusStyles: Record<Status, string> = {
  shipped: 'bg-accent-avocado-flat text-accent-avocado-default',
  planned: 'bg-accent-cabbage-flat text-accent-cabbage-default',
  off: 'bg-accent-ketchup-flat text-accent-ketchup-default',
  open: 'bg-accent-cheese-flat text-accent-cheese-default',
};

const statusLabels: Record<Status, string> = {
  shipped: 'Shipped',
  planned: 'New',
  off: 'Turning off',
  open: 'Open',
};

const Pill = ({ status }: { status: Status }): ReactElement => (
  <span
    className={classNames(
      'w-fit shrink-0 rounded-8 px-2 py-0.5 font-bold typo-caption1',
      statusStyles[status],
    )}
  >
    {statusLabels[status]}
  </span>
);

const Section = ({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}): ReactElement => (
  <section className="flex flex-col gap-4">
    <div className="flex flex-col gap-1">
      <Typography type={TypographyType.Title2} tag={TypographyTag.H2} bold>
        {title}
      </Typography>
      {intro && (
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Tertiary}
        >
          {intro}
        </Typography>
      )}
    </div>
    {children}
  </section>
);

// What runs on the platform now and goes away.
const Before = ({
  status,
  children,
  campaigns = [],
  onOpen,
}: {
  status: Status;
  children: ReactNode;
  campaigns?: typeof todayCampaigns;
  onOpen?: (marketingCta: MarketingCta) => void;
}): ReactElement => (
  <div className="flex flex-col gap-3 rounded-16 border border-border-subtlest-tertiary bg-background-default p-4 tablet:flex-row tablet:items-center">
    <div className="flex min-w-0 flex-1 items-start gap-2">
      <span className="shrink-0 pt-0.5 font-bold text-text-quaternary typo-caption1">
        BEFORE
      </span>
      <Pill status={status} />
      <Typography
        type={TypographyType.Callout}
        color={TypographyColor.Secondary}
        className="min-w-0 flex-1"
      >
        {children}
      </Typography>
    </div>
    {campaigns.length > 0 && (
      <div className="flex shrink-0 flex-wrap gap-2">
        {campaigns.map(({ label, marketingCta }) => (
          <Button
            key={marketingCta.campaignId}
            variant={ButtonVariant.Secondary}
            size={ButtonSize.Small}
            onClick={() => onOpen?.(marketingCta)}
          >
            Open {label}
          </Button>
        ))}
      </div>
    )}
  </div>
);

// One thing that ships, with the production-like preview and what to know.
const Surface = ({
  title,
  note,
  children,
}: {
  title: string;
  note: string;
  children: ReactNode;
}): ReactElement => (
  <article className="flex flex-col gap-3 rounded-16 border border-border-subtlest-tertiary bg-background-default p-4">
    <div className="flex items-center gap-2">
      <Pill status="planned" />
      <Typography type={TypographyType.Body} bold>
        {title}
      </Typography>
    </div>
    <div className="flex min-h-48 items-center justify-center rounded-12 bg-background-subtle p-4">
      {children}
    </div>
    <Typography type={TypographyType.Footnote} color={TypographyColor.Tertiary}>
      {note}
    </Typography>
  </article>
);

// The line the streak and achievement popups gain: one row under their own
// content, no image, no second popup.
const StoreLine = ({ pressed }: { pressed?: boolean }): ReactElement => (
  <div className="flex items-center gap-2 border-t border-border-subtlest-tertiary pt-3">
    <Typography
      type={TypographyType.Footnote}
      color={TypographyColor.Tertiary}
      className="flex-1 text-left"
    >
      {storeLine}
    </Typography>
    <Button
      variant={ButtonVariant.Secondary}
      size={ButtonSize.XSmall}
      icon={<StarIcon />}
      pressed={pressed}
    >
      Rate
    </Button>
  </div>
);

// NewStreakModal at a milestone, rebuilt from its own parts, since the line
// has to sit inside it: the slot iOS uses for its ask card. A new record
// swaps the fire for production's splash and its own copy.
const StreakPopup = ({
  days = 30,
  isRecord = false,
  withStoreLine = true,
  onClose = noop,
}: {
  days?: number;
  isRecord?: boolean;
  withStoreLine?: boolean;
  onClose?: () => void;
}): ReactElement => (
  <div className="flex w-full max-w-[21.25rem] flex-col items-center rounded-16 border border-border-subtlest-secondary bg-background-default px-6 pb-6 shadow-2">
    <div className="relative flex h-14 w-full items-center justify-center tablet:justify-start">
      <Switch
        checked={false}
        inputId="streak-reminder-switch"
        name="streak-reminder"
        defaultTypo
        labelClassName="font-bold"
        compact={false}
      >
        Remind me to keep my streak
      </Switch>
      <ModalClose onClick={onClose} className="!-right-4 top-2" />
    </div>
    <span className="relative flex flex-col items-center justify-center">
      <img
        src={isRecord ? cloudinaryStreakSplash : cloudinaryStreakFire}
        alt={isRecord ? 'A splash design for background' : 'A large fire icon'}
        className={classNames(
          'h-[10rem] text-accent-bacon-default',
          isRecord ? 'ml-2 w-[15rem]' : 'w-[10rem]',
        )}
      />
      <strong className="absolute typo-tera">{days}</strong>
      {isRecord && <span className="absolute mt-44 typo-tera">🏆</span>}
    </span>
    <strong className={classNames('typo-title1', isRecord ? 'mt-20' : 'mt-10')}>
      {isRecord ? 'New streak record!' : `${days} days streak`}
    </strong>
    <p
      className={classNames(
        'text-center text-text-tertiary typo-body',
        isRecord ? 'mt-3' : 'mt-5',
      )}
    >
      {isRecord
        ? 'Epic win! You are in a league of your own'
        : 'New milestone reached! You are unstoppable.'}
    </p>
    <ClickableText
      className="mt-6 justify-center text-center"
      textClassName="typo-footnote"
    >
      Protect your streak with streak freezes
    </ClickableText>
    {withStoreLine && (
      <div className="mt-6 w-full">
        <StoreLine />
      </div>
    )}
    <Checkbox name="show_streaks" className="mt-10" checked={false}>
      Never show this again
    </Checkbox>
  </div>
);

// AchievementCompletionModal's celebrate step, rebuilt from its own parts
// with a production achievement, since the line has to sit inside it.
type Achievement = {
  name: string;
  description: string;
  image: string;
  xp: number;
};

const committedAchievement: Achievement = {
  name: 'Committed',
  description: 'Reach a 50-day reading streak',
  image:
    'https://media.daily.dev/image/upload/v1770222887/achievements/Comitted.png',
  xp: 30,
};

// Mirrors achievementImageFallback from the production fix branch
const achievementImageFallback = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="50" font-size="64" text-anchor="middle" dominant-baseline="central">🎉</text></svg>',
)}`;

const AchievementPopup = ({
  achievement = committedAchievement,
  withStoreLine = true,
  isImageLoading = false,
}: {
  achievement?: Achievement;
  withStoreLine?: boolean;
  isImageLoading?: boolean;
}): ReactElement => (
  <div className="relative flex w-full max-w-[22rem] flex-col gap-4 rounded-16 border border-border-subtlest-secondary bg-background-default p-6 shadow-2">
    <ModalClose className="top-2" onClick={noop} />
    <div className="relative mx-auto mt-2">
      <div className="absolute inset-2 rounded-full bg-accent-cheese-subtler blur-xl" />
      {isImageLoading ? (
        <ElementPlaceholder className="relative size-24 rounded-16" />
      ) : (
        <LazyImage
          imgSrc={achievement.image}
          imgAlt={achievement.name}
          className="relative size-24 rounded-16 object-cover"
          fallbackSrc={achievementImageFallback}
        />
      )}
    </div>
    <div className="flex flex-col items-center gap-2 text-center">
      <Typography tag={TypographyTag.H2} type={TypographyType.Title3} bold>
        Achievement Unlocked!
      </Typography>
      <Typography type={TypographyType.Title4} bold className="break-words">
        {achievement.name}
      </Typography>
      <Typography
        type={TypographyType.Callout}
        color={TypographyColor.Tertiary}
        className="break-words"
      >
        {achievement.description}
      </Typography>
      <div className="text-text-invert rounded-14 bg-accent-cabbage-default px-3 py-1 font-bold typo-subhead">
        +{achievement.xp} XP
      </div>
    </div>
    <Button
      variant={ButtonVariant.Primary}
      size={ButtonSize.Medium}
      icon={<SnapshotIcon />}
    >
      Snapshot
    </Button>
    <Button variant={ButtonVariant.Secondary}>Choose next goal</Button>
    {withStoreLine && <StoreLine />}
    <Checkbox name="disable_achievement_completion" checked={false}>
      Never show this again
    </Checkbox>
  </div>
);

type ToastAction = 'upvote' | 'bookmark';

const toastCopy: Record<ToastAction, string> = {
  upvote: 'Upvoted. Enjoying daily.dev? Rate us.',
  bookmark: 'Bookmarked. Enjoying daily.dev? Rate us.',
};

// Toast markup without the fixed positioning, so it sits in the card. The
// ring is production's auto-dismiss countdown, drawn part way through.
const ReviewToast = ({
  action = 'upvote',
  message,
  actionCopy = 'Rate',
  withRing = false,
}: {
  action?: ToastAction;
  message?: string;
  actionCopy?: string;
  withRing?: boolean;
}): ReactElement => (
  <div className="invert flex w-full max-w-[22.5rem] flex-row items-center gap-2.5 rounded-12 border border-border-subtlest-tertiary bg-background-default py-2 pl-3 pr-2 shadow-3">
    {action === 'upvote' ? (
      <UpvoteIcon secondary className="shrink-0 text-accent-avocado-default" />
    ) : (
      <BookmarkIcon secondary className="shrink-0 text-accent-bun-default" />
    )}
    <NotifMessage>{message ?? toastCopy[action]}</NotifMessage>
    <Button
      variant={ButtonVariant.Subtle}
      size={ButtonSize.XSmall}
      className="shrink-0"
    >
      {actionCopy}
    </Button>
    <button
      type="button"
      aria-label="Dismiss toast notification"
      className="relative grid size-8 shrink-0 place-items-center rounded-full text-text-primary hover:bg-surface-float"
    >
      {withRing && (
        <svg
          viewBox="0 0 36 36"
          className="pointer-events-none absolute inset-0 size-full -rotate-90 text-accent-cabbage-default"
          aria-hidden
        >
          <circle
            cx="18"
            cy="18"
            r="15"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={60}
          />
        </svg>
      )}
      <MiniCloseIcon size={IconSize.Small} />
    </button>
  </div>
);

type Browser = 'Chrome' | 'Edge';

const browserStore: Record<Browser, string> = {
  Chrome: 'the Chrome Web Store',
  Edge: 'Edge Add-ons',
};

const BellNotification = ({
  browser = 'Chrome',
  isRead = false,
}: {
  browser?: Browser;
  isRead?: boolean;
}): ReactElement => (
  <div className="flex w-full max-w-[22.5rem] flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default">
    <div className="flex items-center gap-2 border-b border-border-subtlest-tertiary px-4 py-3">
      <BellIcon />
      <Typography type={TypographyType.Callout} bold>
        Notifications
      </Typography>
    </div>
    <div
      className={classNames(
        'flex gap-3 px-4 py-3',
        !isRead && 'bg-surface-float',
      )}
    >
      <span className="flex size-8 shrink-0 items-center justify-center rounded-10 bg-surface-invert">
        <LogoIcon className={{ container: 'h-5 text-surface-primary' }} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Typography type={TypographyType.Callout}>
          <strong>Two weeks on daily.dev.</strong> If it earned a spot on your
          new tab, a quick rating on {browserStore[browser]} helps other devs
          find us.
        </Typography>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Quaternary}
        >
          {isRead ? '3d' : 'Just now'}
        </Typography>
      </div>
    </div>
  </div>
);

const RateRow = ({
  withRateRow = true,
}: {
  withRateRow?: boolean;
}): ReactElement => (
  <div className="w-full max-w-[22.5rem] rounded-16 border border-border-subtlest-tertiary bg-background-default p-2">
    <ProfileSection
      items={[
        { title: 'Changelog', icon: TerminalIcon, onClick: noop },
        { title: 'Advertise', icon: MegaphoneIcon, onClick: noop },
        { title: 'Docs', icon: DocsIcon, onClick: noop },
        { title: 'Support', icon: FeedbackIcon, onClick: noop },
        ...(withRateRow
          ? [{ title: rateAppTitle, icon: StarIcon, onClick: noop }]
          : []),
      ]}
    />
  </div>
);

// Google's in-app review sheet, drawn from Play's own layout. Google owns
// its text and look, and it follows the phone's light or dark theme; the app
// only decides when to request it.
const PlaySheet = ({
  rating,
  onRate,
  onDone,
}: {
  rating: number;
  onRate: (rating: number) => void;
  onDone: () => void;
}): ReactElement => (
  <div className="flex flex-col gap-4 rounded-t-24 bg-background-default px-5 pb-4 pt-3 shadow-3">
    <span className="mx-auto h-1 w-8 rounded-full bg-border-subtlest-secondary" />
    <div className="flex items-center gap-3">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-10 bg-surface-invert">
        <LogoIcon className={{ container: 'h-6 text-surface-primary' }} />
      </span>
      <div className="flex min-w-0 flex-col">
        <Typography type={TypographyType.Callout} bold>
          daily.dev
        </Typography>
        <Typography
          type={TypographyType.Caption1}
          color={TypographyColor.Tertiary}
        >
          {rating ? 'Posting publicly' : 'Rate this app'}
        </Typography>
      </div>
    </div>
    {!rating && (
      <Typography
        type={TypographyType.Footnote}
        color={TypographyColor.Tertiary}
      >
        Tell others what you think
      </Typography>
    )}
    <div className="flex justify-between px-2">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          aria-label={`${star} star${star > 1 ? 's' : ''}`}
          onClick={() => onRate(star)}
          className={
            star <= rating
              ? 'text-accent-cheese-default'
              : 'text-text-quaternary'
          }
        >
          <StarIcon secondary={star <= rating} size={IconSize.Large} />
        </button>
      ))}
    </div>
    {rating > 0 && (
      <>
        <div className="rounded-8 border border-border-subtlest-secondary px-3 py-3 text-text-quaternary typo-footnote">
          Describe your experience (optional)
        </div>
        <Typography
          type={TypographyType.Caption1}
          color={TypographyColor.Quaternary}
        >
          Reviews are public and include your account and device info.
        </Typography>
      </>
    )}
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-1 text-text-quaternary typo-caption1">
        <GooglePlayIcon size={IconSize.XSmall} />
        Google Play
      </span>
      <div className="flex gap-1">
        <Button
          variant={ButtonVariant.Tertiary}
          size={ButtonSize.Small}
          onClick={onDone}
        >
          Not now
        </Button>
        {rating > 0 && (
          <Button
            variant={ButtonVariant.Primary}
            size={ButtonSize.Small}
            onClick={onDone}
          >
            Submit
          </Button>
        )}
      </div>
    </div>
  </div>
);

type AndroidStep = 'moment' | 'sheet' | 'feed';

const androidSteps: { step: AndroidStep; label: string; note: string }[] = [
  {
    step: 'moment',
    label: '1. Happy moment',
    note: 'The 30-day streak modal, as in production, with no review line. Close it to continue.',
  },
  {
    step: 'sheet',
    label: '2. Play sheet',
    note: 'On close, the web app sends review-request and the app asks Google for its sheet. Pick stars to see it expand.',
  },
  {
    step: 'feed',
    label: '3. Back in the app',
    note: 'Submit and Not now look the same to us: Google never says whether a review was left, or whether the sheet showed at all.',
  },
];

// Android's own chrome around the app: status bar on top, gesture bar at the
// bottom, no browser bar, since the app runs daily.dev full screen in Chrome.
const AndroidPhone = ({
  children,
  className = 'w-72',
}: {
  children?: ReactNode;
  className?: string;
}): ReactElement => (
  <div
    className={classNames(
      className,
      'relative flex h-[36rem] shrink-0 flex-col overflow-hidden rounded-32 border-8 border-surface-invert bg-background-default',
    )}
  >
    <div className="flex h-7 shrink-0 items-center justify-between px-4 font-bold typo-caption1">
      <span>9:41</span>
      <span className="mx-auto size-3 rounded-full bg-surface-invert" />
      <span className="flex items-center gap-1">
        <SignalIcon size={IconSize.XXSmall} />
        <span className="h-2 w-4 rounded-2 border border-text-primary" />
      </span>
    </div>
    <div className="flex h-12 shrink-0 items-center border-b border-border-subtlest-tertiary px-4">
      <LogoIcon className={{ container: 'h-5' }} />
    </div>
    <div className="flex flex-1 flex-col gap-3 p-4">
      {[1, 2, 3].map((card) => (
        <div
          key={card}
          className="flex h-28 flex-col gap-2 rounded-16 border border-border-subtlest-tertiary p-3"
        >
          <span className="h-3 w-3/4 rounded-4 bg-surface-float" />
          <span className="h-3 w-1/2 rounded-4 bg-surface-float" />
          <span className="mt-auto h-12 rounded-8 bg-surface-float" />
        </div>
      ))}
    </div>
    {children}
    <div className="absolute inset-x-0 bottom-0 flex h-5 items-center justify-center">
      <span className="h-1 w-24 rounded-full bg-text-primary" />
    </div>
  </div>
);

const AndroidDemo = (): ReactElement => {
  const [step, setStep] = useState<AndroidStep>('moment');
  const [rating, setRating] = useState(0);
  const current = androidSteps.find((item) => item.step === step);
  const goTo = (next: AndroidStep): void => {
    setRating(0);
    setStep(next);
  };

  return (
    <div className="flex flex-col items-center gap-6 rounded-16 border border-border-subtlest-tertiary bg-background-default p-4 laptop:flex-row laptop:items-start">
      <AndroidPhone>
        {step === 'moment' && (
          <div className="absolute inset-0 flex items-center justify-center bg-overlay-quaternary-onion">
            <div className="w-[21.25rem] shrink-0 scale-[0.78]">
              <StreakPopup
                withStoreLine={false}
                onClose={() => goTo('sheet')}
              />
            </div>
          </div>
        )}
        {step === 'sheet' && (
          <div className="absolute inset-0 flex flex-col justify-end bg-overlay-quaternary-onion pb-5">
            <PlaySheet
              rating={rating}
              onRate={setRating}
              onDone={() => goTo('feed')}
            />
          </div>
        )}
      </AndroidPhone>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex items-center gap-2">
          <Pill status="planned" />
          <Typography type={TypographyType.Body} bold>
            The full flow on a phone
          </Typography>
        </div>
        <div className="flex flex-wrap gap-2">
          {androidSteps.map((item) => (
            <Button
              key={item.step}
              variant={
                item.step === step ? ButtonVariant.Primary : ButtonVariant.Float
              }
              size={ButtonSize.Small}
              onClick={() => goTo(item.step)}
            >
              {item.label}
            </Button>
          ))}
        </div>
        <Typography
          type={TypographyType.Callout}
          color={TypographyColor.Secondary}
        >
          {current?.note}
        </Typography>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Tertiary}
        >
          The same request follows an achievement, an upvote or a bookmark, only
          for people past the minimum and outside the cooldown. Google also caps
          how often its sheet shows, so a request can show nothing. It never
          sits behind a button.
        </Typography>
      </div>
    </div>
  );
};

// One box in the Android message path.
const PathStep = ({
  title,
  detail,
}: {
  title: string;
  detail: string;
}): ReactElement => (
  <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-12 border border-border-subtlest-tertiary bg-background-subtle p-3">
    <Typography type={TypographyType.Footnote} bold>
      {title}
    </Typography>
    <Typography type={TypographyType.Caption1} color={TypographyColor.Tertiary}>
      {detail}
    </Typography>
  </div>
);

const androidPath = [
  {
    title: 'Web app',
    detail:
      'A happy moment passes the rules; postNativeMessage(review-request)',
  },
  {
    title: 'Message channel',
    detail: 'nativeBridge.ts wraps the port the app opens on page load',
  },
  {
    title: 'Android app (v26)',
    detail: 'LauncherActivity gets review-request on the channel',
  },
  {
    title: 'Play review library',
    detail: 'requestReviewFlow, then launchReviewFlow',
  },
  {
    title: "Google's sheet",
    detail: 'Shows, or silently doesn’t; nothing comes back',
  },
];

const Row = ({
  label,
  status,
  children,
}: {
  label: string;
  status: Status;
  children: ReactNode;
}): ReactElement => (
  <li className="flex flex-col gap-2 border-b border-border-subtlest-tertiary py-3 last:border-b-0 tablet:flex-row tablet:items-start">
    <div className="flex w-72 shrink-0 items-center gap-2">
      <Pill status={status} />
      <Typography type={TypographyType.Callout} bold>
        {label}
      </Typography>
    </div>
    <Typography
      type={TypographyType.Callout}
      color={TypographyColor.Secondary}
      className="min-w-0 flex-1"
    >
      {children}
    </Typography>
  </li>
);

// A plain table for the build spec; scrolls sideways on phones.
const Table = ({
  headers,
  rows,
}: {
  headers: string[];
  rows: ReactNode[][];
}): ReactElement => (
  <div className="overflow-x-auto rounded-16 border border-border-subtlest-tertiary bg-background-default">
    <table className="w-full min-w-[40rem] text-left typo-footnote">
      <thead>
        <tr className="border-b border-border-subtlest-tertiary text-text-tertiary">
          {headers.map((header) => (
            <th key={header} className="px-4 py-3 font-bold">
              {header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-text-secondary">
        {rows.map((cells, index) => (
          <tr
            // eslint-disable-next-line react/no-array-index-key
            key={index}
            className="border-b border-border-subtlest-tertiary align-top last:border-b-0"
          >
            {cells.map((cell, cellIndex) => (
              <td
                // eslint-disable-next-line react/no-array-index-key
                key={cellIndex}
                className={classNames(
                  'px-4 py-3',
                  cellIndex === 0 && 'font-bold text-text-primary',
                )}
              >
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Overview = (): ReactElement => {
  const [openCampaign, setOpenCampaign] = useState<MarketingCta | null>(null);

  return (
    <Providers>
      <div className="flex min-h-screen justify-center bg-background-subtle px-4 py-10">
        <div className="flex w-full max-w-[60rem] flex-col gap-12">
          <header className="flex flex-col gap-2">
            <Typography
              type={TypographyType.Caption1}
              color={TypographyColor.Brand}
              bold
            >
              LEAVE A REVIEW
            </Typography>
            <Typography
              type={TypographyType.LargeTitle}
              tag={TypographyTag.H1}
              bold
            >
              What we&apos;re changing
            </Typography>
            <Typography
              type={TypographyType.Body}
              color={TypographyColor.Tertiary}
            >
              The review popover goes away: 1.6% of people who saw it tapped,
              and 1 in 10 saw it 27 or more times. Each platform asks at happy
              moments instead, in the store&apos;s own page or sheet.
            </Typography>
          </header>

          <Section title="Chrome and Edge extension">
            <Before
              status="off"
              campaigns={todayCampaigns.slice(0, 2)}
              onOpen={setOpenCampaign}
            >
              Campaigns 65 and 66: this modal on every new tab until it&apos;s
              closed.
            </Before>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <Surface
                title="Line in the streak popup"
                note="The production milestone modal at 30 days. The line sits above the opt-out, in the slot iOS uses for its ask card. Opens the browser's own store page: Chrome Web Store or Edge Add-ons."
              >
                <StreakPopup />
              </Surface>
              <Surface
                title="Line in the achievement popup"
                note="The production modal with a real achievement. The same row as the streak popup, above the opt-out, so both celebrations read the same."
              >
                <AchievementPopup />
              </Surface>
              <Surface
                title="Toast after an upvote or bookmark"
                note="First word matches the action. Ships behind a flag with a holdout. No claimed-quest trigger: the Chrome Web Store bans incentivized reviews."
              >
                <ReviewToast />
              </Surface>
              <Surface
                title="Day-14 bell notification"
                note="On the first day someone passes the minimum (14 days, 5 active days). Once in a lifetime, in the bell, not over the feed."
              >
                <BellNotification />
              </Surface>
            </div>
          </Section>

          <Section title="Android app">
            <Before
              status="off"
              campaigns={todayCampaigns.slice(2)}
              onOpen={setOpenCampaign}
            >
              Campaign 70: the same modal, linking to Google Play.
            </Before>
            <AndroidDemo />
          </Section>

          <Section
            title="How Android works"
            intro="The Android app is a Trusted Web Activity: it opens daily.dev full screen in Chrome, with no WebView of its own. So the web app can't call into it directly; it talks over a message channel Chrome provides."
          >
            <div className="flex flex-col gap-2 tablet:flex-row">
              {androidPath.map((item) => (
                <PathStep key={item.title} {...item} />
              ))}
            </div>
            <ul className="flex flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default px-4">
              <Row label="Android app" status="planned">
                In dailydotdev/android: add the Play review library
                (com.google.android.play:review), open a post-message channel to
                daily.dev in LauncherActivity, and on review-request run
                requestReviewFlow then launchReviewFlow. Ships as v26.
              </Row>
              <Row label="Web app" status="planned">
                nativeBridge.ts keeps the port the app sends on load and wraps
                it in the existing AndroidBridge shape, so postNativeMessage
                works unchanged, and its other messages start working on Android
                too. review-request is the same message iOS uses.
              </Row>
              <Row label="Spike first" status="open">
                launchReviewFlow needs an app screen in front while Chrome shows
                the page, so the app probably keeps a transparent activity for
                it. Needs Chrome 115 or later.
              </Row>
              <Row label="Older versions" status="planned">
                v25 and older never open the channel, so supports() is false and
                nothing shows. Campaign 70 turns off once v26 reaches most
                people.
              </Row>
              <Row label="Testing" status="open">
                The sheet only shows when the app was installed from Play: test
                through internal app sharing or the internal test track, on a
                real phone. Debug builds show nothing.
              </Row>
              <Row label="Release" status="open">
                Someone with the Play Console and signing key ships v26.
              </Row>
            </ul>
          </Section>

          <Section title="Web and extension menu">
            <Before status="off">Nothing: no way to rate on purpose.</Before>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <Surface
                title="Rate row next to Support"
                note="The iOS row's title. Always visible, since it's only opened on purpose."
              >
                <RateRow />
              </Surface>
            </div>
          </Section>

          <Section
            title="Rules for every ask"
            intro="One new minimum, and the cooldown iOS already uses, so every platform shares one clock."
          >
            <ul className="flex flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default px-4">
              <Row label="Minimum" status="planned">
                At least 14 days since signup and 5 active days. Nothing checks
                account age today.
              </Row>
              <Row label="Cooldown" status="shipped">
                At most once per 120 days across all platforms. Asking anywhere
                sets <code>review_ask_at</code>; segment 143 (&ldquo;asked in
                last 120 days&rdquo;) excludes those people from campaigns.
              </Row>
              <Row label="Bad moments" status="planned">
                Never right after an error, a report, a downvote or a failed
                payment.
              </Row>
              <Row label="Rate row" status="planned">
                Exempt from the cooldown: it never shows on its own.
              </Row>
            </ul>
          </Section>

          <Section
            title="Build spec"
            intro="What each platform, user and surface does, and what has to exist before it can ship."
          >
            <Typography type={TypographyType.Body} bold>
              Platforms and devices
            </Typography>
            <Table
              headers={['Where', 'Asks', 'Rate opens', 'Turns off']}
              rows={[
                [
                  'Chrome extension',
                  'Streak line, achievement line, toast, day-14 bell, menu row',
                  'Chrome Web Store reviews page, new tab',
                  'Campaign 65',
                ],
                [
                  'Edge extension',
                  'Same as Chrome',
                  'Edge Add-ons page, new tab',
                  'Campaign 66',
                ],
                [
                  'Web, desktop Chrome or Edge',
                  'Menu row only',
                  'That browser’s extension store page',
                  '–',
                ],
                [
                  'Web, Safari, Firefox, mobile browsers',
                  'None until the rate row reach question is settled',
                  '–',
                  '–',
                ],
                [
                  'Android app',
                  'Play sheet at streak milestone, achievement, upvote, bookmark',
                  'Google’s in-app review sheet',
                  'Campaign 70, once the release is out',
                ],
              ]}
            />

            <Typography type={TypographyType.Body} bold>
              Users
            </Typography>
            <Table
              headers={['Who', 'Automatic asks', 'Menu row']}
              rows={[
                ['Logged out', 'Never', 'Not shown: the menu needs an account'],
                [
                  'Under 14 days or 5 reading days',
                  'Never. Account age from user.createdAt, reading days from readingStreak.total',
                  'Shown',
                ],
                [
                  'Asked in the last 120 days, on any platform',
                  'Never',
                  'Shown',
                ],
                [
                  'Eligible',
                  'The first happy moment asks once, then the cooldown starts',
                  'Shown',
                ],
                ['Plus', 'Same rules', 'Shown'],
                [
                  'Achievements turned off',
                  'No achievement line; other moments still ask',
                  'Shown',
                ],
                [
                  'In the toast holdout',
                  'No toast; every other ask still runs',
                  'Shown',
                ],
                [
                  'Already reviewed',
                  'We can’t tell. Google hides its sheet on its own; the extension stores don’t',
                  'Shown',
                ],
              ]}
            />

            <Typography type={TypographyType.Body} bold>
              Flows
            </Typography>
            <Table
              headers={['Surface', 'Shows when', 'Tap', 'Logs (target_id)']}
              rows={[
                [
                  'Streak line',
                  'The streak milestone modal (NewStreakModal) at 30+ days, the slot iOS already uses for its card',
                  'Opens the store in a new tab, closes nothing',
                  'streak_milestone',
                ],
                [
                  'Achievement line',
                  'AchievementCompletionModal, after the unlock',
                  'Same',
                  'achievement',
                ],
                [
                  'Toast',
                  'Right after an upvote. After a bookmark, only once the bookmark toast (with Change folder) is gone',
                  'Rate opens the store; X or timeout dismisses',
                  'toast_upvote, toast_bookmark',
                ],
                [
                  'Day-14 bell',
                  'The first day someone passes the minimum, once ever',
                  'Opens the store',
                  'bell_day_14',
                ],
                [
                  'Menu row',
                  'Always, next to Support',
                  'Opens the store; never starts the cooldown',
                  'profile_menu',
                ],
                [
                  'Android sheet',
                  'The same moments, from the web layer',
                  'Google’s sheet; it never reports back',
                  'Same ids as the extension',
                ],
              ]}
            />
            <Typography
              type={TypographyType.Footnote}
              color={TypographyColor.Tertiary}
            >
              Every automatic ask logs an impression, a click and a dismiss with
              target_type app_store_review, and starts the shared cooldown when
              it shows, not when it&apos;s tapped.
            </Typography>

            <Typography type={TypographyType.Body} bold>
              Needed before it ships
            </Typography>
            <ul className="flex flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default px-4">
              <Row label="One cooldown" status="open">
                Today there are two clocks. review_ask_at is written only by
                Customer.io campaigns 74, 75 and 76, and the iOS streak card
                keeps its own date on the device (IndexedDB review_prompt).
                daily-api needs a review-asked date on the user that boot
                returns, the web app writes when an ask shows, and Customer.io
                reads as review_ask_at.
              </Row>
              <Row label="Android release" status="open">
                v26 with the message channel and the Play review library, plus
                the nativeBridge.ts change. See How Android works.
              </Row>
              <Row label="Bell notification" status="open">
                A new notification type in daily-api, sent once by a daily job
                to people who reach the minimum.
              </Row>
              <Row label="Feature flag" status="open">
                A new flag for the extension and web asks, default off, with the
                toast holdout as a variant.
              </Row>
              <Row label="Store links" status="open">
                Chrome Web Store and Edge Add-ons review URLs as constants.
                lib/constants.ts only has playStoreUrl today, the Play listing
                rather than its reviews.
              </Row>
              <Row label="Turning campaigns off" status="open">
                65 and 66 when the extension asks reach 100% of the flag; 70
                when the Android release reaches most users.
              </Row>
              <Row label="Measuring it" status="open">
                Weekly review count and average rating per store, holdout
                against everyone else. Taps aren&apos;t reviews, and no store
                tells us who reviewed.
              </Row>
              <Row label="QA" status="open">
                Light and dark theme, phone width for the Android sheet and
                toast, Chrome and Edge for store links, a cooled-down account
                and a new one.
              </Row>
            </ul>
          </Section>

          <Section title="Open questions">
            <ul className="flex flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default px-4">
              <Row label="Rate row title" status="open">
                &ldquo;Rate daily.dev&rdquo; next to Send feedback, or the iOS
                title, <q>{rateAppTitle}</q>, after Support?
              </Row>
              <Row label="Rate row reach" status="open">
                Add it to the Android app? Safari and Firefox have no store
                page: hide the row there, or link somewhere else?
              </Row>
              <Row label="Bookmark toast" status="open">
                The bookmark toast already has a Change folder button. Ask after
                it closes, as above, or only after upvotes?
              </Row>
              <Row label="Bad moments" status="open">
                The examples are placeholders. Which events block an ask, and
                for how long?
              </Row>
              <Row label="Segment 143" status="open">
                A second ask inside 120 days doesn&apos;t match on its own, so
                the count may be low. Campaigns re-check the field before
                sending, so nothing breaks. Ante to confirm.
              </Row>
            </ul>
          </Section>
        </div>
      </div>
      {openCampaign && (
        <TodayModal
          marketingCta={openCampaign}
          onRequestClose={() => setOpenCampaign(null)}
        />
      )}
    </Providers>
  );
};

// Review furniture for the All states page.
const readIsPageLight = (): boolean =>
  document.documentElement.classList.contains('light');

const useIsPageLight = (): boolean => {
  const [isLight, setIsLight] = useState(readIsPageLight);

  useEffect(() => {
    const observer = new MutationObserver(() => setIsLight(readIsPageLight()));
    observer.observe(document.documentElement, { attributes: true });
    return () => observer.disconnect();
  }, []);

  return isLight;
};

type Tag = 'Production' | 'New' | 'Edge case' | 'Not shown';

const tagStyles: Record<Tag, string> = {
  Production: 'bg-surface-float text-text-tertiary',
  New: 'bg-accent-cabbage-flat text-accent-cabbage-default',
  'Edge case': 'bg-accent-cheese-flat text-accent-cheese-default',
  'Not shown': 'bg-accent-ketchup-flat text-accent-ketchup-default',
};

const State = ({
  title,
  tag,
  note,
  children,
}: {
  title: string;
  tag: Tag;
  note?: string;
  children?: ReactNode;
}): ReactElement => (
  <figure className="flex min-w-0 max-w-full flex-col gap-2">
    <figcaption className="flex max-w-[22.5rem] flex-col gap-1">
      <span className="flex items-center gap-2">
        <span className="font-bold typo-callout">{title}</span>
        <span
          className={classNames(
            'rounded-6 px-1.5 py-0.5 font-bold typo-caption2',
            tagStyles[tag],
          )}
        >
          {tag}
        </span>
      </span>
      {note && <span className="text-text-tertiary typo-footnote">{note}</span>}
    </figcaption>
    {children}
  </figure>
);

const StateGrid = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="flex flex-wrap items-start gap-x-10 gap-y-12">{children}</div>
);

// The toolbar's theme on the left, the other one on the right: .invert flips
// every token inside it.
const ThemePair = ({ children }: { children: ReactNode }): ReactElement => {
  const isLight = useIsPageLight();

  return (
    <div className="flex flex-wrap items-start gap-4">
      {[false, true].map((isInverted) => (
        <div
          key={isInverted ? 'inverted' : 'page'}
          className={classNames(
            'flex flex-col gap-2 rounded-16 bg-background-subtle p-4 text-text-primary',
            isInverted && 'invert',
          )}
        >
          <span className="text-text-quaternary typo-caption1">
            {isLight !== isInverted ? 'Light' : 'Dark'}
          </span>
          {children}
        </div>
      ))}
    </div>
  );
};

const Arrow = ({ label }: { label: string }): ReactElement => (
  <span className="flex shrink-0 flex-col items-center self-center px-1 text-text-quaternary typo-caption1">
    {label}
    <span aria-hidden>→</span>
  </span>
);

// A step in a flow, sized like the thing it shows.
const Step = ({
  index,
  title,
  children,
}: {
  index: number;
  title: string;
  children: ReactNode;
}): ReactElement => (
  <div className="flex min-w-0 flex-col gap-2">
    <span className="font-bold text-text-tertiary typo-caption1">
      {index}. {title}
    </span>
    {children}
  </div>
);

const Note = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="flex w-60 flex-col gap-1 rounded-12 border border-dashed border-border-subtlest-secondary p-3 text-text-tertiary typo-footnote">
    {children}
  </div>
);

const storeUrl: Record<Browser, string> = {
  Chrome: 'chromewebstore.google.com/…/reviews',
  Edge: 'microsoftedge.microsoft.com/addons/…',
};

// The browser's store page in a new tab: the store's own, not ours.
const StoreTab = ({ browser }: { browser: Browser }): ReactElement => (
  <div className="flex w-64 flex-col overflow-hidden rounded-12 border border-border-subtlest-tertiary bg-background-default">
    <div className="flex items-center gap-2 border-b border-border-subtlest-tertiary bg-surface-float px-3 py-2">
      <span className="size-2 rounded-full bg-text-quaternary" />
      <span className="truncate text-text-tertiary typo-caption1">
        {storeUrl[browser]}
      </span>
    </div>
    <div className="flex flex-col gap-2 p-3">
      <Typography type={TypographyType.Footnote} bold>
        daily.dev on {browserStore[browser]}
      </Typography>
      <div className="flex gap-1 text-text-quaternary">
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon key={star} size={IconSize.Small} />
        ))}
      </div>
      <span className="h-8 rounded-8 bg-surface-float" />
    </div>
  </div>
);

const longAchievement: Achievement = {
  name: 'Relentlessly Curious Reader of Every Single Changelog',
  description:
    'Read at least one post every day for 365 days in a row, including weekends, holidays and release days',
  image: committedAchievement.image,
  xp: 1000,
};

const brokenAchievement: Achievement = {
  ...committedAchievement,
  image: 'https://media.daily.dev/image/upload/missing-achievement.png',
};

const qaChecks = [
  'Light and dark theme on every surface; the toast inverts against the page',
  'Phone, tablet and laptop widths: the popups fit at 320 wide, the toast wraps and never covers the bottom nav or the sponsor strip',
  'Keyboard: Tab reaches Rate in each popup and the toast, Enter opens the store, Esc closes the popup; focus returns where it was',
  'Screen reader: the toast is announced once (role alert); Rate has a clear name',
  'Chrome opens the Chrome Web Store reviews page, Edge opens Edge Add-ons, each in a new tab, and the popup stays open',
  'A fresh account (under 14 days or 5 reading days) never sees an automatic ask; the menu row still shows',
  'After any ask shows, no other automatic ask for 120 days on any platform, including iOS',
  'The bookmark toast with Change folder is never replaced by the review toast',
  'Toast holdout sees every other ask but no toast',
  'Achievements turned off: no achievement line, the streak line still works',
  'Each ask logs impression, click and dismiss with target_type app_store_review and its target_id',
  'Campaigns 65, 66 and 70 stop once the flag reaches 100% (70 after the Android release)',
  'Android: installed from Play, the sheet shows after the moment; on v25 or older nothing happens',
];

const devices = [
  { label: 'Phone · 375', width: 375, height: 812, shown: 200 },
  { label: 'Tablet · 768', width: 768, height: 1024, shown: 300 },
  { label: 'Laptop · 1280', width: 1280, height: 800, shown: 420 },
  { label: 'Desktop · 1920', width: 1920, height: 1080, shown: 520 },
];

const AllStates = (): ReactElement => {
  const theme = useIsPageLight() ? 'light' : 'dark';

  return (
    <Providers>
      <div className="flex min-h-screen justify-center bg-background-default px-4 py-10">
        <div className="flex w-full max-w-[90rem] flex-col gap-16">
          <header className="flex max-w-[45rem] flex-col gap-2">
            <Typography
              type={TypographyType.Caption1}
              color={TypographyColor.Brand}
              bold
            >
              LEAVE A REVIEW · ALL STATES
            </Typography>
            <Typography
              type={TypographyType.LargeTitle}
              tag={TypographyTag.H1}
              bold
            >
              Every case to check
            </Typography>
            <Typography
              type={TypographyType.Body}
              color={TypographyColor.Tertiary}
            >
              Each case is tagged New (what we build), Production (unchanged),
              Edge case, or Not shown (who gets nothing). Pairs show both themes
              side by side; the toolbar theme sets which one is on the left.
              Buttons marked live react to hover, focus and click.
            </Typography>
          </header>

          <Section
            title="1. Streak popup"
            intro="NewStreakModal at a milestone. The line only shows to people past the minimum and outside the cooldown."
          >
            <StateGrid>
              <State
                title="Eligible, 30 days"
                tag="New"
                note="The line sits above the opt-out."
              >
                <ThemePair>
                  <StreakPopup />
                </ThemePair>
              </State>
              <State
                title="Four-digit streak"
                tag="Edge case"
                note="The number sits on the fire at typo-tera; 1,000 days is the widest it gets."
              >
                <StreakPopup days={1000} />
              </State>
              <State
                title="New streak record"
                tag="New"
                note="Production's record version: splash, trophy and its own copy. The line takes the same slot."
              >
                <StreakPopup days={120} isRecord />
              </State>
              <State
                title="Not eligible"
                tag="Production"
                note="Under the minimum, asked in the last 120 days, or in a platform with no store: the production modal, unchanged."
              >
                <StreakPopup withStoreLine={false} />
              </State>
              <State
                title="Popup turned off"
                tag="Not shown"
                note="Never show this again, checked earlier: no popup, so no line. The other asks still run."
              />
            </StateGrid>
          </Section>

          <Section
            title="2. Achievement popup"
            intro="AchievementCompletionModal's celebrate step, after an unlock."
          >
            <StateGrid>
              <State title="Eligible" tag="New">
                <ThemePair>
                  <AchievementPopup />
                </ThemePair>
              </State>
              <State
                title="Long name and description"
                tag="Edge case"
                note="Both wrap; the line and buttons keep their place."
              >
                <AchievementPopup achievement={longAchievement} />
              </State>
              <State
                title="Image loading"
                tag="Edge case"
                note="A placeholder at the image's size while it loads, so nothing jumps."
              >
                <AchievementPopup isImageLoading />
              </State>
              <State
                title="Image fails"
                tag="Edge case"
                note="LazyImage swaps in a 🎉 emoji so the square never stays empty. Production's current fallback, daily.dev/default-achievement.png, returns 404; the fix ships in its own PR."
              >
                <AchievementPopup achievement={brokenAchievement} />
              </State>
              <State title="Not eligible" tag="Production">
                <AchievementPopup withStoreLine={false} />
              </State>
              <State
                title="Achievements turned off"
                tag="Not shown"
                note="No popup, so no line. The streak line and toast still work."
              />
            </StateGrid>
          </Section>

          <Section
            title="3. Rate button"
            intro="The same Rate button in both popups. It opens the store in a new tab right away, so it has no loading or disabled state."
          >
            <StateGrid>
              <State title="Default" tag="New">
                <div className="w-[21.25rem]">
                  <StoreLine />
                </div>
              </State>
              <State
                title="Live"
                tag="New"
                note="Hover it, Tab to it for the focus ring, click it."
              >
                <div className="w-[21.25rem]">
                  <StoreLine />
                </div>
              </State>
              <State title="Pressed" tag="New">
                <div className="w-[21.25rem]">
                  <StoreLine pressed />
                </div>
              </State>
              <State
                title="Phone width, 320"
                tag="Edge case"
                note="The text wraps to two lines; Rate stays on the right."
              >
                <div className="w-[17rem]">
                  <StoreLine />
                </div>
              </State>
            </StateGrid>
          </Section>

          <Section
            title="4. Toast"
            intro="Right after an upvote, or after a bookmark once its own toast is gone."
          >
            <StateGrid>
              <State title="After an upvote" tag="New">
                <ThemePair>
                  <ReviewToast />
                </ThemePair>
              </State>
              <State title="After a bookmark" tag="New">
                <ReviewToast action="bookmark" />
              </State>
              <State
                title="Auto-dismiss on"
                tag="New"
                note="With the auto-dismiss setting on, production's ring counts down on the close button."
              >
                <ReviewToast withRing />
              </State>
              <State
                title="Phone width, 320"
                tag="Edge case"
                note="The message wraps; Rate and close keep their size."
              >
                <div className="w-[17rem]">
                  <ReviewToast />
                </div>
              </State>
              <State
                title="Bookmark first"
                tag="Production"
                note="The bookmark toast with Change folder shows first. The review toast only follows once it's gone, never on top of it."
              >
                <div className="flex flex-col gap-2">
                  <ReviewToast
                    action="bookmark"
                    message="Bookmarked! Saved to Quick saves"
                    actionCopy="Change folder"
                  />
                  <span className="text-center text-text-quaternary typo-caption1">
                    then, once it closes
                  </span>
                  <ReviewToast action="bookmark" />
                </div>
              </State>
              <State
                title="Above the sponsor strip"
                tag="Edge case"
                note="Non-Plus users on tablet and up have a strip at the bottom; the toast lifts clear of it."
              >
                <div className="relative flex h-40 w-[25rem] flex-col justify-end overflow-hidden rounded-12 border border-border-subtlest-tertiary bg-background-subtle">
                  <div className="flex justify-center px-4 pb-3">
                    <ReviewToast />
                  </div>
                  <div className="flex h-10 items-center justify-center bg-surface-float text-text-quaternary typo-caption1">
                    Sponsor strip
                  </div>
                </div>
              </State>
              <State
                title="Holdout, cooldown or new account"
                tag="Not shown"
                note="The upvote or bookmark works as today, with no toast."
              />
            </StateGrid>
          </Section>

          <Section
            title="5. Day-14 bell notification"
            intro="Sent once, on the first day someone passes the minimum."
          >
            <StateGrid>
              <State title="Chrome, unread" tag="New">
                <ThemePair>
                  <BellNotification />
                </ThemePair>
              </State>
              <State title="Edge, unread" tag="New">
                <BellNotification browser="Edge" />
              </State>
              <State title="Read" tag="New">
                <BellNotification isRead />
              </State>
              <State title="Phone width, 320" tag="Edge case">
                <div className="w-[17rem]">
                  <BellNotification />
                </div>
              </State>
              <State
                title="Web without the extension"
                tag="Not shown"
                note="No store to send them to, so no notification."
              />
            </StateGrid>
          </Section>

          <Section
            title="6. Menu row"
            intro="Always there, only opened on purpose, so it never starts the cooldown."
          >
            <StateGrid>
              <State title="Chrome or Edge" tag="New">
                <ThemePair>
                  <RateRow />
                </ThemePair>
              </State>
              <State title="Live" tag="New" note="Hover and focus the rows.">
                <RateRow />
              </State>
              <State
                title="Safari, Firefox, mobile browsers"
                tag="Not shown"
                note="No extension store page, so the menu stays as today until the reach question is settled."
              >
                <RateRow withRateRow={false} />
              </State>
              <State
                title="Logged out"
                tag="Not shown"
                note="The profile menu needs an account."
              />
            </StateGrid>
          </Section>

          <Section
            title="7. Google Play sheet"
            intro="Google's own sheet; we only choose when to request it. It follows the phone's theme."
          >
            <StateGrid>
              <State title="Opened" tag="New">
                <ThemePair>
                  <div className="w-72">
                    <PlaySheet rating={0} onRate={noop} onDone={noop} />
                  </div>
                </ThemePair>
              </State>
              <State title="One star" tag="New">
                <div className="w-72">
                  <PlaySheet rating={1} onRate={noop} onDone={noop} />
                </div>
              </State>
              <State title="Five stars" tag="New">
                <div className="w-72">
                  <PlaySheet rating={5} onRate={noop} onDone={noop} />
                </div>
              </State>
              <State
                title="Small phone"
                tag="Edge case"
                note="Google lays it out; shown to check the moment around it still reads."
              >
                <AndroidPhone className="w-64">
                  <div className="absolute inset-0 flex flex-col justify-end bg-overlay-quaternary-onion pb-5">
                    <PlaySheet rating={4} onRate={noop} onDone={noop} />
                  </div>
                </AndroidPhone>
              </State>
              <State
                title="Google skips it"
                tag="Not shown"
                note="Google caps how often the sheet shows. The request runs, nothing appears, and our cooldown still starts."
              >
                <AndroidPhone />
              </State>
              <State
                title="App v25 or older"
                tag="Not shown"
                note="No message channel, so the web app never asks."
              />
            </StateGrid>
          </Section>

          <Section
            title="8. Flows"
            intro="Each ask from the moment to what happens after."
          >
            <div className="flex flex-col gap-10">
              <div className="flex flex-col gap-3">
                <Typography type={TypographyType.Body} bold>
                  Streak or achievement line, Chrome
                </Typography>
                <div className="flex flex-wrap items-start gap-3">
                  <Step index={1} title="Milestone">
                    <div className="w-[21.25rem]">
                      <StreakPopup />
                    </div>
                  </Step>
                  <Arrow label="Rate" />
                  <Step index={2} title="New tab">
                    <StoreTab browser="Chrome" />
                  </Step>
                  <Arrow label="after" />
                  <Step index={3} title="Back on daily.dev">
                    <Note>
                      The popup is still open. The cooldown started when the
                      line showed, so no automatic ask for 120 days.
                    </Note>
                  </Step>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Typography type={TypographyType.Body} bold>
                  Toast, Edge
                </Typography>
                <div className="flex flex-wrap items-start gap-3">
                  <Step index={1} title="Upvote">
                    <Button
                      variant={ButtonVariant.Tertiary}
                      size={ButtonSize.Small}
                      icon={<UpvoteIcon secondary />}
                      pressed
                    >
                      42
                    </Button>
                  </Step>
                  <Arrow label="right away" />
                  <Step index={2} title="Toast">
                    <ReviewToast withRing />
                  </Step>
                  <Arrow label="Rate" />
                  <Step index={3} title="New tab">
                    <StoreTab browser="Edge" />
                  </Step>
                  <Arrow label="or" />
                  <Step index={4} title="Close or timeout">
                    <Note>
                      The toast goes away. It counts as asked: the cooldown
                      started when it showed.
                    </Note>
                  </Step>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Typography type={TypographyType.Body} bold>
                  Day-14 bell
                </Typography>
                <div className="flex flex-wrap items-start gap-3">
                  <Step index={1} title="Daily job">
                    <Note>
                      Finds people who passed the minimum today and were never
                      sent it.
                    </Note>
                  </Step>
                  <Arrow label="sends" />
                  <Step index={2} title="Bell">
                    <BellNotification />
                  </Step>
                  <Arrow label="click" />
                  <Step index={3} title="New tab">
                    <StoreTab browser="Chrome" />
                  </Step>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Typography type={TypographyType.Body} bold>
                  Menu row
                </Typography>
                <div className="flex flex-wrap items-start gap-3">
                  <Step index={1} title="Profile menu">
                    <RateRow />
                  </Step>
                  <Arrow label="click" />
                  <Step index={2} title="New tab">
                    <StoreTab browser="Chrome" />
                  </Step>
                  <Arrow label="after" />
                  <Step index={3} title="Nothing else">
                    <Note>
                      Opening it on purpose doesn&apos;t start the cooldown, so
                      the automatic asks keep their schedule.
                    </Note>
                  </Step>
                </div>
              </div>
              <div className="flex flex-col gap-3">
                <Typography type={TypographyType.Body} bold>
                  Android
                </Typography>
                <AndroidDemo />
              </div>
            </div>
          </Section>

          <Section
            title="9. Loading and errors"
            intro="Where each surface can wait or fail."
          >
            <StateGrid>
              <State
                title="Popups"
                tag="Production"
                note="They open from data that's already loaded, so the only wait is the achievement image (section 2)."
              />
              <State
                title="Toast and menu row"
                tag="Production"
                note="No data to load; they render with the action."
              />
              <State
                title="Bell list"
                tag="Production"
                note="Production's notification list loading state, unchanged."
              />
              <State
                title="Store page"
                tag="Edge case"
                note="Opens in the browser's own tab. If the store is down or the reader is offline, the browser shows it; the popup isn't affected."
              />
              <State
                title="Play sheet"
                tag="Edge case"
                note="Google shows its own wait, or nothing. We never hear back, so there's no error to show."
              />
            </StateGrid>
          </Section>

          <Section
            title="10. Screen sizes"
            intro="Real frames at each width, in the toolbar theme. Click one to use it live."
          >
            <div className="flex flex-col gap-8">
              {[
                {
                  storyId: 'leave-a-review-popover--device-streak',
                  title: 'Streak popup over the feed',
                },
                {
                  storyId: 'leave-a-review-popover--device-toast',
                  title: 'Toast over the feed',
                },
              ].map((scene) => (
                <div key={scene.storyId} className="flex flex-col gap-3">
                  <Typography type={TypographyType.Body} bold>
                    {scene.title}
                  </Typography>
                  <div className="flex flex-wrap items-start gap-6">
                    {devices.map((device) => (
                      <div
                        key={device.label}
                        className="flex flex-col gap-2"
                        style={{ width: device.shown }}
                      >
                        <span className="text-text-tertiary typo-footnote">
                          {device.label}
                        </span>
                        <Frame
                          storyId={scene.storyId}
                          title={`${scene.title}, ${device.label}`}
                          width={device.width}
                          height={device.height}
                          theme={theme}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="11. QA checklist">
            <ul className="flex flex-col gap-2 rounded-16 border border-border-subtlest-tertiary bg-background-default p-4">
              {qaChecks.map((check) => (
                <li key={check}>
                  <Checkbox name={check} checked={false}>
                    {check}
                  </Checkbox>
                </li>
              ))}
            </ul>
          </Section>
        </div>
      </div>
    </Providers>
  );
};

// A feed page at the frame's own width: bottom nav on phones, the sponsor
// strip on tablet and up, with a surface on top.
const DeviceScene = ({
  scene,
}: {
  scene: 'streak' | 'toast';
}): ReactElement => (
  <Providers>
    <div className="relative flex h-screen flex-col overflow-hidden bg-background-default">
      <div className="flex h-14 shrink-0 items-center border-b border-border-subtlest-tertiary px-4">
        <LogoIcon className={{ container: 'h-6' }} />
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-1 content-start gap-4 overflow-hidden p-4 tablet:grid-cols-2 laptop:grid-cols-3 desktop:grid-cols-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((card) => (
          <div
            key={card}
            className="flex h-64 flex-col gap-2 rounded-16 border border-border-subtlest-tertiary p-4"
          >
            <span className="h-3 w-3/4 rounded-4 bg-surface-float" />
            <span className="h-3 w-1/2 rounded-4 bg-surface-float" />
            <span className="mt-auto h-32 rounded-12 bg-surface-float" />
          </div>
        ))}
      </div>
      <div className="flex h-14 shrink-0 items-center justify-center border-t border-border-subtlest-tertiary text-text-quaternary typo-caption1 tablet:hidden">
        Bottom navigation
      </div>
      <div className="hidden h-12 shrink-0 items-center justify-center bg-surface-float text-text-quaternary typo-caption1 tablet:flex">
        Sponsor strip
      </div>
      {scene === 'streak' && (
        <div className="absolute inset-0 flex items-end justify-center bg-overlay-quaternary-onion tablet:items-center">
          <StreakPopup />
        </div>
      )}
      {scene === 'toast' && (
        <div className="absolute inset-x-0 bottom-16 flex justify-center px-4 tablet:bottom-14">
          <ReviewToast withRing />
        </div>
      )}
    </div>
  </Providers>
);

const meta: Meta = {
  title: 'Growth/App Store reviews/Leave a review popover',
  id: 'leave-a-review-popover',
  parameters: { layout: 'fullscreen' },
};

export default meta;

type Story = StoryObj;

export const Plan: Story = {
  name: 'Overview',
  render: () => <Overview />,
};

export const States: Story = {
  name: 'All states',
  render: () => <AllStates />,
};

// Loaded in the All states frames at each device width.
export const DeviceStreak: Story = {
  name: 'Device: streak popup',
  render: () => <DeviceScene scene="streak" />,
};

export const DeviceToast: Story = {
  name: 'Device: toast',
  render: () => <DeviceScene scene="toast" />,
};
