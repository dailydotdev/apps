// this file was created to contain all custom temporary colors (outside the guideline)
// and it is ideal to have this file to contain fewer colors as possible
// we should eventually convert the custom colors to be part of the guideline once it is deemed to be used frequently

import colors from './colors';

export const devcardBorder = `color-mix(in srgb, ${colors.salt[90]}, transparent 20%)`;

export const bookmarkProviderListBg =
  'linear-gradient(180deg, var(--theme-actions-bookmark-float) 0%, color-mix(in srgb, var(--theme-accent-bun-bolder), transparent 100%) 100%)';

export const briefCardBorder = '1px solid #EFD5C8';

export const briefCardBg =
  'linear-gradient(180deg, rgba(239, 213, 200, 0.16) 0%, rgba(210, 233, 227, 0.16) 25.96%, rgba(198, 222, 250, 0.16) 53.37%, rgba(196, 199, 251, 0.16) 79.33%, rgba(199, 182, 250, 0.16) 100%)';

export const briefButtonBg =
  'linear-gradient(270deg, #EFD5C8 0%, #D2E9E3 25.96%, #C6DEFA 53.37%, #C4C7FB 79.33%, #C7B6FA 100%)';

export const briefCardBgSecondary =
  'linear-gradient(180deg, #EFD5C8 0%, #D2E9E3 25.96%, #C6DEFA 53.37%, #C4C7FB 79.33%, #C7B6FA 100%)';

export const cvUploadBannerBg =
  'linear-gradient(270deg, rgba(239, 213, 200, 0.16) 0%, rgba(210, 233, 227, 0.16) 25.96%, rgba(198, 222, 250, 0.16) 53.37%, rgba(196, 199, 251, 0.16) 79.33%, rgba(199, 182, 250, 0.16) 100%)';

export const recruiterPremiumPlanBg =
  'radial-gradient(76.99% 27.96% at 53.99% 54.97%, #BA56E1 0%, rgba(114, 41, 240, 0.08) 50%)';

export const profileCompletionCardBorder =
  '1px solid color-mix(in srgb, var(--theme-accent-cabbage-subtler), transparent 50%)';

export const profileCompletionCardBg =
  'linear-gradient(180deg, color-mix(in srgb, var(--theme-accent-cabbage-bolder), transparent 92%) 0%, color-mix(in srgb, var(--theme-accent-cabbage-bolder), transparent 96%) 100%)';

export const profileCompletionButtonBg =
  'color-mix(in srgb, var(--theme-accent-cabbage-default), transparent 20%)';

// Plus sale: a dusk-to-sunset wash behind a faded Plus mark. The Plus page
// forces dark theme, so these are tuned against a dark surface only.
export const plusSaleBannerBg =
  'linear-gradient(96deg, #2A1152 0%, #6A2585 34%, #D9534B 72%, #F4A83A 100%)';

export const plusSaleBannerGlow =
  'radial-gradient(60% 120% at 78% 120%, rgba(255, 214, 132, 0.45) 0%, rgba(255, 122, 89, 0) 70%)';

// Keeps the copy legible where it overlaps the bright end of the gradient,
// which on narrow screens reaches under the text.
export const plusSaleBannerScrim =
  'linear-gradient(90deg, rgba(24, 9, 46, 0.88) 0%, rgba(24, 9, 46, 0.62) 45%, rgba(24, 9, 46, 0) 100%)';

export const plusSaleMarkColor =
  'color-mix(in srgb, var(--theme-actions-plus-default), #FFFFFF 58%)';

export const plusSaleLabelBg =
  'linear-gradient(90deg, #F4A83A 0%, #E05C4B 100%)';

// Black Friday: a near-black panel lit by a Plus-pink glow, with a gold
// eyebrow and badge. Also tuned for the dark theme the Plus page forces.
export const plusBlackFridayBannerBg =
  'linear-gradient(110deg, #050505 0%, #0E0A14 55%, #24092F 100%)';

export const plusBlackFridayBannerGlow =
  'radial-gradient(55% 140% at 92% 110%, rgba(206, 61, 243, 0.55) 0%, rgba(206, 61, 243, 0) 70%)';

export const plusBlackFridayBannerScrim =
  'repeating-linear-gradient(135deg, rgba(255, 255, 255, 0.025) 0 0.5rem, rgba(255, 255, 255, 0) 0.5rem 1rem)';

export const plusBlackFridayAccent = '#FFD24D';

export const plusBlackFridayMarkColor =
  'color-mix(in srgb, var(--theme-actions-plus-default), transparent 70%)';

export const plusBlackFridayLabelBg =
  'linear-gradient(90deg, #FFD24D 0%, #F59E0B 100%)';

// Third-party brand colours for the onboarding acquisition channel marks.
export const acquisitionBrandColors = {
  x: '#000000',
  reddit: '#FF4500',
  linkedIn: '#0A66C2',
  youTube: '#FF0000',
  gitHub: '#181717',
  openAI: '#000000',
  favicon: '#FFFFFF',
  glyph: '#FFFFFF',
} as const;

// Verified seal: the check stays dark in both themes, since white on gold is
// too weak to read.
export const verifiedSealCheck = colors.pepper[90];

// Verified Company Squad card: two blurred orbs of gold light under
// frosted glass, with a gold hairline.
export const verifiedSquadCardBg =
  'color-mix(in srgb, var(--theme-background-default) 58%, transparent)';

export const verifiedSquadCardShadow =
  'inset 0 0 0 1px color-mix(in srgb, var(--theme-text-verified) 55%, transparent)';

export const verifiedSquadCardGlow =
  'radial-gradient(70% 120% at 12% 20%, color-mix(in srgb, var(--theme-text-verified) 70%, transparent), transparent 60%), radial-gradient(70% 120% at 95% 110%, color-mix(in srgb, var(--theme-accent-bun-default) 55%, transparent), transparent 60%)';

// The top of a cover that runs behind the phone's status bar and block:
// dark enough for light status text and the floating squares to read.
export const shellCoverScrim = `linear-gradient(to bottom, color-mix(in srgb, ${colors.pepper[90]}, transparent 65%), transparent)`;

// Marketplace hero behind card copy: dark on the left where the words sit,
// clear on the right so the illustration still shows.
export const marketplaceHeroScrim = `linear-gradient(90deg, color-mix(in srgb, ${colors.pepper[90]}, transparent 15%) 0%, color-mix(in srgb, ${colors.pepper[90]}, transparent 45%) 55%, transparent 100%)`;

// Featured Squad card: the Verified card's design in water blue, so gold
// reads as verified only
export const featuredSquadCardShadow =
  'inset 0 0 0 1px color-mix(in srgb, var(--theme-accent-water-default) 55%, transparent)';

export const featuredSquadCardGlow =
  'radial-gradient(70% 120% at 12% 20%, color-mix(in srgb, var(--theme-accent-water-default) 70%, transparent), transparent 60%), radial-gradient(70% 120% at 95% 110%, color-mix(in srgb, var(--theme-accent-blueCheese-default) 55%, transparent), transparent 60%)';

// Squad discovery: the page colour under a banner's words, so they read in
// both themes.
export const squadBannerScrim =
  'linear-gradient(to top, var(--theme-background-default) 8%, color-mix(in srgb, var(--theme-background-default), transparent 35%) 45%, transparent 80%)';

// Peeking neighbours of a rail fade toward its edges; an edge with nothing
// beyond it drops its fade. The width comes from `--squad-rail-fade`.
export const squadRailFadeMask = ({
  isAtStart,
  isAtEnd,
}: {
  isAtStart: boolean;
  isAtEnd: boolean;
}): string => {
  const fade = 'var(--squad-rail-fade, 2.5rem)';
  const start = isAtStart ? '0px' : fade;
  const end = isAtEnd ? '0px' : fade;

  return `linear-gradient(to right, transparent, black ${start}, black calc(100% - ${end}), transparent)`;
};

// daily.dev for Startups: the lavender of its checklists and offers, softer
// than the cabbage accent.
export const startupsLavender = '#D8B4FE';

// Text and glyphs on a lavender or green fill, in both themes
export const startupsLavenderInk = '#111827';

export const startupsLavenderTint = `color-mix(in srgb, ${startupsLavender} 10%, transparent)`;

export const startupsLavenderBorder = `color-mix(in srgb, ${startupsLavender} 32%, transparent)`;

export const startupsLavenderWash = `linear-gradient(100deg, color-mix(in srgb, ${startupsLavender} 20%, transparent), color-mix(in srgb, ${startupsLavender} 6%, transparent))`;

export const startupsLavenderGlow = `linear-gradient(180deg, color-mix(in srgb, ${startupsLavender} 9%, transparent), transparent 160px)`;
