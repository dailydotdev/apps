import type { ThemeMode } from '../../../contexts/SettingsContext';
import type { AnonymousUser, LoggedUser } from '../../../lib/user';
import type { AcquisitionChannel } from '../../../graphql/users';
import type { BrowserName } from '../../../lib/func';

export enum FunnelStepType {
  ReadingReminder = 'readingReminder',
  EditTags = 'editTags',
  InstallPwa = 'installPwa',
  HeroLanding = 'heroLanding',
  BrowserExtension = 'browserExtension',
  Acquisition = 'acquisition',
  UserRole = 'userRole',
}

export enum FunnelBackgroundVariant {
  Blank = 'blank',
  Default = 'default',
  Light = 'light',
  Bottom = 'bottom',
  Top = 'top',
  CircleTop = 'circleTop',
  CircleBottom = 'circleBottom',
  Hourglass = 'hourglass',
  Cheese = 'cheese',
  BlueCheese = 'blueCheese',
  Onion = 'onion',
  Water = 'water',
  Burger = 'burger',
}

export enum FunnelStepTransitionType {
  Skip = 'skip',
  Complete = 'complete',
}

export const COMPLETED_STEP_ID = 'finish' as const;
export const NEXT_STEP_ID = 'next' as const;

export type FunnelStepTransitionCallback<Details = Record<string, unknown>> =
  (transition: { type: FunnelStepTransitionType; details?: Details }) => void;

export interface FunnelStepCommonParameters {
  backgroundType?: FunnelBackgroundVariant;
  cta?: string;
  reverse?: boolean;
  version?: string;
}

type FunnelStepParameters<Params = Record<string, unknown>> = {
  [key in keyof Params]: Params[key];
} & FunnelStepCommonParameters & {
    [p: string]: unknown;
  };

export type FunnelStepTransition = {
  on: FunnelStepTransitionType;
  destination:
    | FunnelStep['id']
    | typeof COMPLETED_STEP_ID
    | typeof NEXT_STEP_ID;
  cta?: string;
  placement?: 'default' | 'bottom' | 'top';
};

interface FunnelStepCommon<T = FunnelStepParameters> {
  id: string;
  name?: string;
  parameters: FunnelStepParameters<T>;
  transitions: FunnelStepTransition[];
  isActive?: boolean;
  onRegisterStepToSkip?: (type: FunnelStepType, shouldSkip: boolean) => void;
}

export interface FunnelChapter {
  id: string;
  title?: string;
  steps: Array<FunnelStep>;
}

export interface FunnelStepReadingReminder extends FunnelStepCommon<{
  headline: string;
}> {
  type: FunnelStepType.ReadingReminder;
  onTransition: FunnelStepTransitionCallback;
}

export interface FunnelStepEditTags extends FunnelStepCommon<{
  headline: string;
  cta?: string;
  minimumRequirement: number;
  // Tag names to surface first on the selection grid, set per funnel (e.g.
  // cloud-related tags for a campaign cohort).
  featuredTags?: string[];
}> {
  type: FunnelStepType.EditTags;
  onTransition: FunnelStepTransitionCallback<{
    tags: string[];
  }>;
}

export interface FunnelStepInstallPwa extends FunnelStepCommon<{
  headline: string;
}> {
  type: FunnelStepType.InstallPwa;
  onTransition: FunnelStepTransitionCallback;
}

// Redesigned signup landing — the "hero". Its own step type so its
// individually toggleable building blocks don't collide with the original
// organic signup. Each parameter is optional; the renderer applies defaults.
export type FunnelSignupHeroBackground =
  | 'cards'
  | 'split'
  | 'desk'
  // Marketing-site parity: the form in a left column with the long landing
  // page's hero cover artwork framed in the right one.
  | 'panel'
  // The homepage's hero artwork full-bleed as the right half.
  | 'horizon';
export type FunnelSignupHeroImageMode = 'image' | 'colors';
export type FunnelSignupOauthOrder = 'githubFirst' | 'googleFirst';

export interface FunnelStepHeroLanding extends FunnelStepCommon<{
  headline?: string;
  background?: FunnelSignupHeroBackground;
  imageMode?: FunnelSignupHeroImageMode;
  imageMobile?: string;
  showOrbs?: boolean;
  oauthOrder?: FunnelSignupOauthOrder;
  forceDarkTheme?: boolean;
}> {
  type: FunnelStepType.HeroLanding;
  onTransition: FunnelStepTransitionCallback<{
    user: LoggedUser | AnonymousUser;
  }>;
}

export interface FunnelStepBrowserExtension extends FunnelStepCommon<{
  headline?: string;
  explainer?: string;
  cta?: string;
  skip?: string;
  showReviews?: boolean;
  video?: string;
}> {
  type: FunnelStepType.BrowserExtension;
  onTransition: FunnelStepTransitionCallback<{
    browserName: BrowserName;
  }>;
}

export interface FunnelStepAcquisition extends FunnelStepCommon<{
  headline?: string;
  explainer?: string;
  cta?: string;
  // Subset and ordering of the channels to offer; omitted = all of them.
  options?: AcquisitionChannel[];
  // The feed's acquisition card shuffles so the first option isn't favoured.
  shuffle?: boolean;
  // 'tile' puts every mark in the same favicon-style rounded square.
  iconStyle?: 'logo' | 'tile';
  skip?: string;
}> {
  type: FunnelStepType.Acquisition;
  onTransition: FunnelStepTransitionCallback<{
    acquisitionChannel: AcquisitionChannel;
  }>;
}

export interface FunnelUserRoleOption {
  // Stored as the profile's job title, except for `Other`.
  value: string;
  label: string;
}

export interface FunnelStepUserRole extends FunnelStepCommon<{
  headline?: string;
  explainer?: string;
  cta?: string;
  roles?: FunnelUserRoleOption[];
}> {
  type: FunnelStepType.UserRole;
  onTransition: FunnelStepTransitionCallback<{
    role: string;
  }>;
}

export type FunnelStep =
  | FunnelStepReadingReminder
  | FunnelStepEditTags
  | FunnelStepInstallPwa
  | FunnelStepHeroLanding
  | FunnelStepBrowserExtension
  | FunnelStepAcquisition
  | FunnelStepUserRole;

export type FunnelPosition = {
  chapter: number;
  step: number;
};

interface FunnelParameters {
  theme: {
    mode: ThemeMode;
  };
}

export interface FunnelJSON {
  id: string;
  version: number;
  parameters: Partial<FunnelParameters>;
  entryPoint: FunnelStep['id'];
  chapters: Array<FunnelChapter>;
  redirectOnFinish?: string;
}

export const stepsWithHeader = [
  FunnelStepType.BrowserExtension,
] as const satisfies Array<FunnelStepType>;
export const stepsWithOnlySkipHeader: Array<(typeof stepsWithHeader)[number]> =
  [FunnelStepType.BrowserExtension];
export const stepsFullWidth: Array<FunnelStepType> = [
  FunnelStepType.HeroLanding,
  FunnelStepType.EditTags,
  FunnelStepType.BrowserExtension,
  FunnelStepType.InstallPwa,
];
// These size themselves from `funnelStepRail`, which the stepper's narrower
// column would clamp.
export const stepsFullWidthOnboarding: Array<FunnelStepType> = [
  FunnelStepType.ReadingReminder,
  FunnelStepType.Acquisition,
  FunnelStepType.UserRole,
];
