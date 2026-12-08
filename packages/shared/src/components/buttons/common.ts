import React from 'react';
import classNames from 'classnames';

import type { ButtonColor } from '../../styles/buttonColors';
import { buttonVariantColors } from '../../styles/buttonColors';
import type { IconProps } from '../Icon';
import { IconSize } from '../Icon';

export enum ButtonSize {
  XLarge = 'xlarge',
  Large = 'large',
  Medium = 'medium',
  Small = 'small',
  XSmall = 'xsmall',
}

export enum ButtonVariant {
  Primary = 'primary',
  Secondary = 'secondary',
  Tertiary = 'tertiary',
  Float = 'tertiaryFloat',
  Subtle = 'subtle',
  Option = 'option',
  Quiz = 'quiz',
}

export enum ButtonIconPosition {
  Left = 'left',
  Right = 'right',
  Top = 'top',
}

export const SizeToClassName: Record<ButtonSize, string> = {
  [ButtonSize.XLarge]: 'h-14 rounded-16 typo-title3',
  [ButtonSize.Large]: 'h-12 rounded-14 typo-body',
  [ButtonSize.Medium]: 'h-10 rounded-12 typo-callout',
  [ButtonSize.Small]: 'h-8 rounded-10 typo-footnote',
  [ButtonSize.XSmall]: 'h-6 rounded-8 typo-caption1',
};

export const HorizontalPadding: Record<ButtonSize, string> = {
  [ButtonSize.XLarge]: 'px-7',
  [ButtonSize.Large]: 'px-6',
  [ButtonSize.Medium]: 'px-4',
  [ButtonSize.Small]: 'px-3',
  [ButtonSize.XSmall]: 'px-2',
};

export const IconSidePadding: Record<
  ButtonSize,
  { left: string; right: string }
> = {
  [ButtonSize.XLarge]: { left: 'pl-5 pr-7', right: 'pl-7 pr-5' },
  [ButtonSize.Large]: { left: 'pl-4 pr-6', right: 'pl-6 pr-4' },
  [ButtonSize.Medium]: { left: 'pl-2 pr-4', right: 'pl-4 pr-2' },
  [ButtonSize.Small]: { left: 'pl-1.5 pr-3', right: 'pl-3 pr-1.5' },
  [ButtonSize.XSmall]: { left: 'pl-1 pr-2', right: 'pl-2 pr-1' },
};

export const SizeToGap: Record<ButtonSize, string> = {
  [ButtonSize.XLarge]: 'gap-2',
  [ButtonSize.Large]: 'gap-1.5',
  [ButtonSize.Medium]: 'gap-1',
  [ButtonSize.Small]: 'gap-1',
  [ButtonSize.XSmall]: 'gap-1',
};

export const IconOnlySizeToClassName: Record<ButtonSize, string> = {
  [ButtonSize.XLarge]: 'h-16 w-16 p-0 rounded-16 typo-title3',
  [ButtonSize.Large]: 'h-12 w-12 p-0 rounded-14 typo-body',
  [ButtonSize.Medium]: 'h-10 w-10 p-0 rounded-12 typo-callout',
  [ButtonSize.Small]: 'h-8 w-8 p-0 rounded-10 typo-footnote',
  [ButtonSize.XSmall]: 'h-6 w-6 p-0 rounded-8 typo-caption1',
};

export const VariantToClassName: Record<ButtonVariant, string> = {
  [ButtonVariant.Primary]: 'btn-primary',
  [ButtonVariant.Secondary]: 'btn-secondary',
  [ButtonVariant.Tertiary]: 'btn-tertiary',
  [ButtonVariant.Float]: 'btn-tertiaryFloat',
  [ButtonVariant.Subtle]: 'btn-subtle',
  [ButtonVariant.Option]: 'btn-option gap-1',
  [ButtonVariant.Quiz]: 'btn-quiz',
};

type VariantColors = typeof buttonVariantColors;

type ColoredVariant = Extract<ButtonVariant, keyof VariantColors>;

type ColorsOfVariant = {
  [V in ColoredVariant]: Record<VariantColors[V][number], true>;
};

export type ButtonColorOf<V extends ButtonVariant> = V extends ColoredVariant
  ? keyof ColorsOfVariant[V]
  : never;

export type ButtonVariantColor = {
  [V in ColoredVariant]: { variant: V; color: keyof ColorsOfVariant[V] };
}[ColoredVariant];

export type ButtonVariantWithColor<C extends ButtonColor> = {
  [V in ColoredVariant]: C extends keyof ColorsOfVariant[V] ? V : never;
}[ColoredVariant];

// Pairs a variant with a color it comes in; given a union of variants, only a
// color every one of them comes in type checks.
export const buttonVariantColor = <V extends ColoredVariant>(
  variant: V,
  color?: keyof ColorsOfVariant[V],
): ButtonVariantColor | { variant: V; color?: never } =>
  ({ variant, color }) as ButtonVariantColor;

const variantColors: Partial<
  Record<ButtonVariant, ReadonlyArray<ButtonColor>>
> = buttonVariantColors;

export const getVariantColorClassName = (
  variant: ButtonVariant,
  color: ButtonColor,
): string | undefined =>
  variantColors[variant]?.includes(color)
    ? `btn-${variant}-${color}`
    : undefined;

const buttonSizeToIconSize: Record<ButtonSize, IconSize> = {
  [ButtonSize.XLarge]: IconSize.XLarge,
  [ButtonSize.Large]: IconSize.Large,
  [ButtonSize.Medium]: IconSize.Medium,
  [ButtonSize.Small]: IconSize.Small,
  [ButtonSize.XSmall]: IconSize.XSmall,
};

export const useGetIconWithSize = (
  size: ButtonSize,
  iconOnly: boolean,
  iconPosition: ButtonIconPosition,
): ((
  icon: React.ReactElement<IconProps>,
  iconSecondaryOnHover?: boolean,
) => React.ReactElement<IconProps>) => {
  return (icon: React.ReactElement<IconProps>, iconSecondaryOnHover = false) =>
    React.cloneElement(icon, {
      secondary: iconSecondaryOnHover
        ? !icon.props?.secondary
        : icon.props?.secondary,
      size: icon.props?.size ?? buttonSizeToIconSize[size],
      className: classNames(
        icon.props.className,
        'btn-icon',
        !iconOnly && 'text-base',
        !iconOnly &&
          iconPosition === ButtonIconPosition.Left &&
          'btn-icon-left',
        !iconOnly &&
          iconPosition === ButtonIconPosition.Right &&
          'btn-icon-right',
        !iconOnly && iconPosition === ButtonIconPosition.Top && 'btn-icon-top',
      ),
    });
};

// CardAction bypasses this map and sets its icon size per density.
const buttonSizeToIconSizeV2: Record<ButtonSize, IconSize> = {
  [ButtonSize.XLarge]: IconSize.XLarge,
  [ButtonSize.Large]: IconSize.Large,
  [ButtonSize.Medium]: IconSize.Medium,
  [ButtonSize.Small]: IconSize.Small,
  [ButtonSize.XSmall]: IconSize.XSmall,
};

export const useGetIconWithSizeV2 = (
  size: ButtonSize,
  iconOnly: boolean,
  iconPosition: ButtonIconPosition,
): ((
  icon: React.ReactElement<IconProps>,
  iconSecondaryOnHover?: boolean,
) => React.ReactElement<IconProps>) => {
  return (icon: React.ReactElement<IconProps>, iconSecondaryOnHover = false) =>
    React.cloneElement(icon, {
      secondary: iconSecondaryOnHover
        ? !icon.props?.secondary
        : icon.props?.secondary,
      size: icon.props?.size ?? buttonSizeToIconSizeV2[size],
      className: classNames(
        icon.props.className,
        'btn-icon',
        !iconOnly && 'text-base',
        !iconOnly &&
          iconPosition === ButtonIconPosition.Left &&
          'btn-icon-left',
        !iconOnly &&
          iconPosition === ButtonIconPosition.Right &&
          'btn-icon-right',
        !iconOnly && iconPosition === ButtonIconPosition.Top && 'btn-icon-top',
      ),
    });
};
