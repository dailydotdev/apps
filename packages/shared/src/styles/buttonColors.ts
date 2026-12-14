import { ColorName } from './colors';

// Every color some `Button` variant comes in.
// eslint-disable-next-line no-redeclare
export const ButtonColor = {
  BlueCheese: ColorName.BlueCheese,
  Avocado: ColorName.Avocado,
  Cheese: ColorName.Cheese,
  Bun: ColorName.Bun,
  Ketchup: ColorName.Ketchup,
  Bacon: ColorName.Bacon,
  Cabbage: ColorName.Cabbage,
  Water: ColorName.Water,
  Twitter: ColorName.Twitter,
  WhatsApp: ColorName.WhatsApp,
  Facebook: ColorName.Facebook,
  Reddit: ColorName.Reddit,
  LinkedIn: ColorName.LinkedIn,
  Telegram: ColorName.Telegram,
} as const;

export type ButtonColor = (typeof ButtonColor)[keyof typeof ButtonColor];

// `ButtonV2` takes a color on Tertiary only, and `tailwind/buttons-v2.ts`
// generates `btn-v2-tertiary-{color}` for these.
// eslint-disable-next-line no-redeclare
export const ButtonV2Color = {
  BlueCheese: ColorName.BlueCheese,
  Avocado: ColorName.Avocado,
  Cheese: ColorName.Cheese,
  Bun: ColorName.Bun,
  Ketchup: ColorName.Ketchup,
  Cabbage: ColorName.Cabbage,
  Water: ColorName.Water,
} as const;

export type ButtonV2Color = (typeof ButtonV2Color)[keyof typeof ButtonV2Color];

// The colors each `Button` variant comes in, keyed by variant. Only these
// `btn-{variant}-{color}` classes are generated (`tailwind/buttons.ts`), and
// `Button`'s types accept only these combinations.
export const buttonVariantColors = {
  primary: [
    ButtonColor.Avocado,
    ButtonColor.Bacon,
    ButtonColor.BlueCheese,
    ButtonColor.Cabbage,
    ButtonColor.Ketchup,
    ButtonColor.Facebook,
    ButtonColor.LinkedIn,
    ButtonColor.Reddit,
    ButtonColor.Telegram,
    ButtonColor.Twitter,
    ButtonColor.WhatsApp,
  ],
  secondary: [
    ButtonColor.Avocado,
    ButtonColor.Bacon,
    ButtonColor.BlueCheese,
    ButtonColor.Cabbage,
    ButtonColor.Cheese,
    ButtonColor.Ketchup,
  ],
  tertiary: [
    ButtonColor.Avocado,
    ButtonColor.Bacon,
    ButtonColor.BlueCheese,
    ButtonColor.Bun,
    ButtonColor.Cabbage,
    ButtonColor.Cheese,
    ButtonColor.Ketchup,
    ButtonColor.Water,
  ],
  tertiaryFloat: [
    ButtonColor.Avocado,
    ButtonColor.Bacon,
    ButtonColor.Cabbage,
    ButtonColor.Ketchup,
  ],
  subtle: [ButtonColor.BlueCheese, ButtonColor.Ketchup],
} as const;
