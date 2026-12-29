import { ButtonSize } from '../../buttons/common';

// Six actions with counters have to fit the 272px min card width on their
// intrinsic widths alone, because buttons never shrink (global flex-shrink: 0).
export const FEED_ACTION_BUTTON_SIZE = ButtonSize.XSmall;

export const actionCounterClassName = 'tabular-nums typo-footnote';
export const largeActionCounterLabelClassName =
  '!pl-0 -ml-[0.15625rem] pr-0 !font-normal';
