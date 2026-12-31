import classNames from 'classnames';
import { useLaptopLayout } from './useLaptopLayout';
import { useBanner } from '../useBanner';

// The chat screens scroll internally, so they must stop exactly at the
// viewport. The subtractions are what sits above them in each layout.
// A phone page without the bottom bar only clears the home indicator. On
// laptop the promotional banner is fixed at 2.75rem and the layout pads the page
// by as much, so the screen gives that back too.
export const useChatShellHeight = (hasBottomBar = true): string => {
  const isLaptopLayout = useLaptopLayout();
  const { isAvailable: hasBanner } = useBanner();

  return classNames(
    hasBottomBar
      ? 'h-[calc(100dvh-var(--shell-top,3.5rem)-var(--shell-bottom,4rem)-var(--safe-area-top,0px))]'
      : 'h-[calc(100dvh-var(--shell-top,3.5rem)-env(safe-area-inset-bottom,0px)-var(--safe-area-top,0px))]',
    'tablet:h-[calc(100dvh-3.5rem)]',
    isLaptopLayout && !hasBanner && 'laptop:h-[calc(100dvh-1.75rem-2px)]',
    isLaptopLayout && hasBanner && 'laptop:h-[calc(100dvh-4.5rem-2px)]',
  );
};
