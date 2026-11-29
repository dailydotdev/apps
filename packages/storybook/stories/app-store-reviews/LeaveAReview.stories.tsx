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
import { UpvoteIcon } from '@dailydotdev/shared/src/components/icons/Upvote';
import { BellIcon } from '@dailydotdev/shared/src/components/icons/Bell';
import { SnapshotIcon } from '@dailydotdev/shared/src/components/icons/Snapshot';
import { ModalClose } from '@dailydotdev/shared/src/components/modals/common/ModalClose';
import { LazyImage } from '@dailydotdev/shared/src/components/LazyImage';
import { Checkbox } from '@dailydotdev/shared/src/components/fields/Checkbox';
import { Switch } from '@dailydotdev/shared/src/components/fields/Switch';
import { ClickableText } from '@dailydotdev/shared/src/components/buttons/ClickableText';
import { cloudinaryStreakFire } from '@dailydotdev/shared/src/lib/image';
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
const StoreLine = (): ReactElement => (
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
    >
      Rate
    </Button>
  </div>
);

// NewStreakModal at a 30-day milestone, rebuilt from its own parts, since
// the line has to sit inside it: the slot iOS uses for its ask card.
const StreakPopup = ({
  withStoreLine = true,
  onClose = noop,
}: {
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
        src={cloudinaryStreakFire}
        alt="A large fire icon"
        className="h-[10rem] w-[10rem] text-accent-bacon-default"
      />
      <strong className="absolute typo-tera">30</strong>
    </span>
    <strong className="mt-10 typo-title1">30 days streak</strong>
    <p className="mt-5 text-center text-text-tertiary typo-body">
      New milestone reached! You are unstoppable.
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
const committedAchievement = {
  name: 'Committed',
  description: 'Reach a 50-day reading streak',
  image:
    'https://media.daily.dev/image/upload/v1770222887/achievements/Comitted.png',
  xp: 30,
};

const AchievementPopup = (): ReactElement => (
  <div className="relative flex w-full max-w-[22rem] flex-col gap-4 rounded-16 border border-border-subtlest-secondary bg-background-default p-6 shadow-2">
    <ModalClose className="top-2" onClick={noop} />
    <div className="relative mx-auto mt-2">
      <div className="absolute inset-2 rounded-full bg-accent-cheese-subtler blur-xl" />
      <LazyImage
        imgSrc={committedAchievement.image}
        imgAlt={committedAchievement.name}
        className="relative size-24 rounded-16 object-cover"
        fallbackSrc="https://daily.dev/default-achievement.png"
      />
    </div>
    <div className="flex flex-col items-center gap-2 text-center">
      <Typography tag={TypographyTag.H2} type={TypographyType.Title3} bold>
        Achievement Unlocked!
      </Typography>
      <Typography type={TypographyType.Title4} bold>
        {committedAchievement.name}
      </Typography>
      <Typography
        type={TypographyType.Callout}
        color={TypographyColor.Tertiary}
      >
        {committedAchievement.description}
      </Typography>
      <div className="text-text-invert rounded-14 bg-accent-cabbage-default px-3 py-1 font-bold typo-subhead">
        +{committedAchievement.xp} XP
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
    <StoreLine />
    <Checkbox name="disable_achievement_completion" checked={false}>
      Never show this again
    </Checkbox>
  </div>
);

// Toast markup without the fixed positioning, so it sits in the card.
const ReviewToast = (): ReactElement => (
  <div className="invert flex w-full max-w-[22.5rem] flex-row items-center gap-2.5 rounded-12 border border-border-subtlest-tertiary bg-background-default py-2 pl-3 pr-2 shadow-3">
    <UpvoteIcon secondary className="shrink-0 text-accent-avocado-default" />
    <NotifMessage>Upvoted. Enjoying daily.dev? Rate us.</NotifMessage>
    <Button variant={ButtonVariant.Subtle} size={ButtonSize.XSmall}>
      Rate
    </Button>
    <button
      type="button"
      aria-label="Dismiss toast notification"
      className="grid size-8 shrink-0 place-items-center rounded-full text-text-primary hover:bg-surface-float"
    >
      <MiniCloseIcon size={IconSize.Small} />
    </button>
  </div>
);

const BellNotification = (): ReactElement => (
  <div className="flex w-full max-w-[22.5rem] flex-col rounded-16 border border-border-subtlest-tertiary bg-background-default">
    <div className="flex items-center gap-2 border-b border-border-subtlest-tertiary px-4 py-3">
      <BellIcon />
      <Typography type={TypographyType.Callout} bold>
        Notifications
      </Typography>
    </div>
    <div className="flex gap-3 bg-surface-float px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-10 bg-surface-invert">
        <LogoIcon className={{ container: 'h-5 text-surface-primary' }} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <Typography type={TypographyType.Callout}>
          <strong>Two weeks on daily.dev.</strong> If it earned a spot on your
          new tab, a quick rating on the Chrome Web Store helps other devs find
          us.
        </Typography>
        <Typography
          type={TypographyType.Footnote}
          color={TypographyColor.Quaternary}
        >
          Just now
        </Typography>
      </div>
    </div>
  </div>
);

const RateRow = (): ReactElement => (
  <div className="w-full max-w-[22.5rem] rounded-16 border border-border-subtlest-tertiary bg-background-default p-2">
    <ProfileSection
      items={[
        { title: 'Changelog', icon: TerminalIcon, onClick: noop },
        { title: 'Advertise', icon: MegaphoneIcon, onClick: noop },
        { title: 'Docs', icon: DocsIcon, onClick: noop },
        { title: 'Support', icon: FeedbackIcon, onClick: noop },
        { title: rateAppTitle, icon: StarIcon, onClick: noop },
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
    <div className="flex items-center justify-between">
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
const AndroidPhone = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="relative flex h-[36rem] w-72 shrink-0 flex-col overflow-hidden rounded-32 border-8 border-surface-invert bg-background-default">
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

const meta: Meta = {
  title: 'Growth/App Store reviews/Leave a review popover',
  id: 'leave-a-review-popover',
  parameters: { layout: 'fullscreen' },
};

export default meta;

type Story = StoryObj;

// Named like the component so the sidebar shows one entry.
export const Plan: Story = {
  name: 'Leave a review popover',
  render: () => <Overview />,
};
