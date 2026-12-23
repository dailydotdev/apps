import type { FeedAdTemplate } from './feed';
import type { FeedSettingsKeys } from '../contexts/FeedContext';
import type { PlusItemStatus } from '../components/plus/PlusListItem';
import { isDevelopment } from './constants';
import { BriefingType } from '../graphql/posts';
import type { HeroCardsConfig } from '../types';
import { PostType } from '../types';
import { Feature } from './feature';

export { Feature } from './feature';

const feature = {
  feedVersion: new Feature('feed_version', 15),
  feedAdSpot: new Feature('feed_ad_spot', 2),
  searchVersion: new Feature('search_version2', 3),
  featureTheme: new Feature('feature_theme', {}),
  showRoadmap: new Feature('show_roadmap', true),
};

export const followingFeedVersion = new Feature('following_feed_version', 2);
export const popularFeedVersion = new Feature('popular_feed_version', 2);
export const upvotedFeedVersion = new Feature('upvoted_feed_version', 2);
export const discussedFeedVersion = new Feature('discussed_feed_version', 2);
export const latestFeedVersion = new Feature('latest_feed_version', 2);
export const customFeedVersion = new Feature('custom_feed_version', 2);
// @ts-expect-error stale feature without default
export const plusTakeoverContent = new Feature<{
  title: string;
  description: string;
  features: Array<{ label: string; status: PlusItemStatus }>;
  cta: string;
  shouldShowRefund: boolean;
  shouldShowReviews: boolean;
}>('plus_takeover_content');

export const featurePlusCtaCopy = new Feature('plus_cta_copy', {
  full: 'Level Up with Plus',
  short: 'Upgrade',
});

export const featureJobsUI = new Feature('jobs_ui', false);

// Off by default, turned on in GrowthBook. Gates the App Store review asks on
// iOS: the profile menu row, the streak milestone card and the sheet behind
// the `app_store_review` marketing CTA.
export const featureAppStoreReview = new Feature('app_store_review', false);

export const featureIntegrationListings = new Feature('integration_listings', {
  zapier: '',
  raycast: '',
});

export const featureAdSlotLifecycle = new Feature('ad_slot_lifecycle', false);

export const featureFeedAdTemplate = new Feature('feed_ad_template', {
  default: {
    adStart: 2,
  },
} as Record<FeedSettingsKeys, FeedAdTemplate>);

export const featureValidLanguages = new Feature('valid_languages', {
  en: 'English',
  es: 'Spanish',
  de: 'German',
  fr: 'French',
  it: 'Italian',
  'zh-Hans': 'Chinese (Simplified)',
  'pt-BR': 'Portuguese (Brazil)',
  'pt-PT': 'Portuguese (Portugal)',
  ja: 'Japanese',
  ko: 'Korean',
});

export const featureReadingReminderHeroCopy = new Feature(
  'reading_reminder_hero_copy',
  {
    title: 'Never miss a learning day',
    subtitle: 'Turn on your daily reading reminder and keep your routine.',
  },
);

export { feature };

export const featureCores = new Feature('cores', isDevelopment);

// automated streak freeze: auto-apply purchased freezes on missed reading days
export const featureStreakFreeze = new Feature('streak_freeze', isDevelopment);
export const briefCardFeedFeature = new Feature(
  'brief_card_feed',
  isDevelopment,
);

export const briefGeneratePricing = new Feature<Record<BriefingType, number>>(
  'brief_generate_pricing',
  {
    [BriefingType.Daily]: 300,
    [BriefingType.Weekly]: 500,
  },
);

export const briefFeedEntrypointPage = new Feature<false | number>(
  'brief_feed_banner_page',
  0,
);

export const briefUIFeature = new Feature('brief_ui', isDevelopment);
export const boostSettingsFeature = new Feature('boost_settings', {
  min: 1000,
  max: 100000,
  step: 1000,
  default_cores: 5000,
  default_days: 7,
});

export const adImprovementsV3Feature = new Feature('ad_improvements_v3', false);

// Experiment: ad disclosure wording. Control names the advertiser ("Promoted by
// Vercel"); the treatments drop the advertiser and disclose with a plain "Ad",
// with the strictest arm also removing the "Advertise here" self-promo so the
// card carries a single disclosure. Measured on ad CTR (see `adLogEvent`).
// Default MUST stay Control — GrowthBook ramps the arms.
export enum AdLabelVariant {
  Control = 'control',
  Ad = 'ad',
  AdOnly = 'ad_only',
}
export const featureAdLabel = new Feature<AdLabelVariant>(
  'ad_label',
  AdLabelVariant.Control,
);

// The list ad card's header takes a post's two lines: the advertiser's name in
// bold, the "Promoted" disclosure under it.
export const featureAdListNativeHeader = new Feature(
  'ad_list_native_header',
  false,
);

export const featureProfileCompletionIndicator = new Feature(
  'profile_completion_indicator',
  0,
);

export const questsFeature = new Feature('quests', true);

// Experiment: the reading reminder step becomes a single ask, the push
// preview with the reminder preset to 9 AM and "Turn on notifications".
// Default MUST stay `false` — it is the control.
export const featureOnboardingReminderPushOnly = new Feature(
  'onboarding_reminder_push_only',
  false,
);

export const featureUpvoteCountThreshold = new Feature<{
  threshold: number;
  belowThresholdLabel: string;
  newWindowHours: number;
}>('upvote_count_threshold', {
  threshold: 0,
  belowThresholdLabel: '',
  newWindowHours: 24,
});

export enum FeedChipsVariant {
  None = 'none',
  V2 = 'v2',
  V3 = 'v3',
}
export const featureFeedChips = new Feature<FeedChipsVariant>(
  'feed_chips',
  FeedChipsVariant.V3,
);

export enum OnboardingChromeVariant {
  /** Control: the flat page surface, no progress dots. */
  Control = 'control',
  /** Variant: the animated edge-aura frame plus dots under the CTA. */
  Aura = 'aura',
}
export const featureOnboardingChrome = new Feature<OnboardingChromeVariant>(
  'onboarding_chrome',
  OnboardingChromeVariant.Control,
);

/**
 * Experiment: the sponsor strip — a logo wall docked under the main feeds.
 *
 * On in development and off everywhere else, the way `cores` and
 * `quest_offers` are: `isDevelopment` is false in a production build, so
 * this cannot ship the experiment to anyone — GrowthBook ramps it — while a
 * local session still gets the strip without anybody forcing a flag.
 */
export const featureSponsorStrip = new Feature('sponsor_strip', isDevelopment);

export const featureHeroCards = new Feature<HeroCardsConfig>('hero_cards', {
  enabled: false,
  minSpacing: 10,
  startIndex: 4,
  chipLabels: {
    breaking: 'Breaking',
    major: 'Major',
    notable: 'Notable',
    breakout: 'Breaking out',
    evergreen: 'Evergreen',
  },
  allowedPostTypes: {
    [PostType.Article]: true,
    [PostType.VideoYouTube]: true,
    [PostType.Share]: false,
    [PostType.Freeform]: false,
    [PostType.Collection]: false,
  },
});

// Who can use Looking for group at all: the board, posts, reach-outs and the
// badge on avatars. It rides on direct messages, since an accepted reach-out
// becomes a chat. Keep the default `false`, GrowthBook ramps it.
export const featureLfg = new Feature('lfg', false);

export type PlusSaleTheme = 'summer' | 'blackFriday';

export type PlusSaleConfig = {
  /** Paddle discount id (`dsc_...`). Empty means no sale is running. */
  discountId: string;
  /** Coupon code shown as marketing copy; it is applied automatically. */
  code: string;
  label: string;
  headline: string;
  description: string;
  /** ISO date. The sale expires here even if the flag is left on. */
  endDate: string;
  /** Look of the /plus banner and price label; summer when unset. */
  theme?: PlusSaleTheme;
};

// The advertised discount, code and expiry travel with the id they describe, so
// the copy can't outlive or contradict what Paddle applies. The committed
// default is the off state; its copy is never reachable without a discount id.
export const featurePlusSale = new Feature<PlusSaleConfig>(
  'plus_sale_campaign',
  {
    discountId: '',
    code: 'SUMMER50',
    label: '50% off',
    headline: 'Summer sale: 50% off Plus',
    description: 'Code SUMMER50 is already applied. Offer ends August 31.',
    endDate: '2026-09-01T00:00:00.000Z',
  },
);

// Shows ads to a Plus member wherever a free reader would get them, so the
// team can see ads without leaving Plus. Off is the default: Plus stays ad-free.
export const featureForceAd = new Feature('force_ad', false);

export const featureAdEntityParams = new Feature('ad_entity_params', false);

// Weekly picks: gates the home card, the /bookmarks button and /picks/new.
// Only evaluated once the home card would show, so the experiment enrolls
// just the readers it can reach; the other entry points follow that
// enrollment. The public page /picks/:id is never gated so shared links keep
// working.
export const featureWeeklyPicks = new Feature('weekly_picks_v2', false);

// The home card's background checks: this week's picks and reading signals,
// fetched on every signed-in home load. A plain rollout flag with no
// experiment rule, so evaluating it enrolls nobody: it is the kill switch
// for the checks and keeps them to the experiment's traffic share.
export const featureWeeklyPicksChecks = new Feature(
  'weekly_picks_checks',
  false,
);

// clickbait_shield_new_users: days of Clickbait Shield a new signup gets. The
// API decides the arm at signup without allocating; the apps only evaluate it
// (and so enroll the user) when a clickbait title is shown inside the
// exposure window. See useClickbaitShieldExposure.
export const featureClickbaitShieldNewUsers = new Feature(
  'clickbait_shield_new_users',
  0,
);

// Sign-up asks for the experience level as one-tap options instead of a
// dropdown. Evaluated only when a sign-up form shows the field.
export const featureExperienceLevelPicker = new Feature(
  'experience_level_picker',
  false,
);

// Links to Gmail and Outlook under the verification code. Evaluated only on
// laptop and up, when the reader still has to look the code up.
export const featureVerificationInboxLinks = new Feature(
  'verification_inbox_links',
  false,
);
