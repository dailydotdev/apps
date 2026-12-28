import type { NextRouter } from 'next/router';
import { motion } from './constants';

// The page under a sideways swipe between segments: it comes along with the
// finger, the mark under the tabs moves toward the neighbor's label, and a
// release either brings both back or lets the next page in from the side it
// was pulled from. With no neighbor on that side the page resists, as a
// scroll at its end does.

// The next page is not drawn until it is there, so the page follows at less
// than the finger's pace rather than uncover an empty screen.
const followRate = 0.5;
const resistRate = 0.12;
// The mark reaches the neighbor's label when the finger has crossed this much
// of the screen.
const markTravel = 0.6;
const leaveShift = 0.3;
const arriveShift = 0.2;
const dimmed = 0.4;
// A page that takes longer than this to arrive comes in without a move.
const holdLimit = 1200;

const canMove = (): boolean =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// A pinned piece inside a moving box would jump to that box.
const hasPinned = (page: HTMLElement): boolean =>
  Array.from(page.querySelectorAll('.fixed')).some(
    (element) => element.getClientRects().length > 0,
  );

const findPage = (): HTMLElement | null => {
  const page = document.querySelector('main');
  return page && canMove() && !hasPinned(page) ? page : null;
};

const clear = (page: HTMLElement): void => {
  page.style.removeProperty('transform');
  page.style.removeProperty('opacity');
  page.style.removeProperty('transition');
};

const travel = (
  page: HTMLElement,
  { x, opacity, duration }: { x: string; opacity: number; duration: number },
): void => {
  Object.assign(page.style, {
    transition: `transform ${duration}ms var(--shell-ease-travel), opacity ${duration}ms ease-out`,
    transform: `translateX(${x})`,
    opacity: `${opacity}`,
  });
};

interface Mark {
  element: HTMLElement;
  // Where the mark stands under each label.
  places: number[];
}

const findMark = (): Mark | null => {
  const row = document.querySelector<HTMLElement>(
    '.shell-block [data-shell-row]',
  );
  const element = row?.querySelector<HTMLElement>('[data-tab-mark]');
  if (!row || !element) {
    return null;
  }
  const { left } = row.getBoundingClientRect();
  return {
    element,
    places: Array.from(row.querySelectorAll('[data-tab-label]')).map(
      (label) => {
        const box = label.getBoundingClientRect();
        return (
          box.left -
          left +
          row.scrollLeft +
          box.width / 2 -
          element.offsetWidth / 2
        );
      },
    ),
  };
};

let endMove: (() => void) | undefined;

export interface SegmentDrag {
  move: (deltaX: number) => void;
  cancel: () => void;
  // Call before the navigation, which it follows through the router's events.
  commit: (isForward: boolean, events: NextRouter['events']) => void;
}

export const startSegmentDrag = (from: number, count: number): SegmentDrag => {
  endMove?.();
  const page = findPage();
  const mark = findMark();

  const placeMark = (left: number, transition: string) => {
    if (mark && Number.isFinite(left)) {
      mark.element.style.transition = transition;
      mark.element.style.transform = `translateX(${left}px)`;
    }
  };

  return {
    move: (deltaX) => {
      const to = from + (deltaX < 0 ? 1 : -1);
      const hasNeighbor = to >= 0 && to < count;
      const progress = Math.min(
        1,
        Math.abs(deltaX) / (window.innerWidth * markTravel),
      );
      if (page) {
        Object.assign(page.style, {
          transition: 'none',
          transform: `translateX(${
            deltaX * (hasNeighbor ? followRate : resistRate)
          }px)`,
          opacity: `${hasNeighbor ? 1 - progress * (1 - dimmed) : 1}`,
        });
      }
      if (mark && hasNeighbor) {
        const start = mark.places[from];
        placeMark(start + (mark.places[to] - start) * progress, 'none');
      }
    },
    cancel: () => {
      if (mark) {
        placeMark(mark.places[from], '');
      }
      if (!page) {
        return;
      }
      travel(page, { x: '0px', opacity: 1, duration: motion.snap });
      const timer = setTimeout(() => endMove?.(), motion.snap);
      endMove = () => {
        endMove = undefined;
        clearTimeout(timer);
        clear(page);
      };
    },
    commit: (isForward, events) => {
      // The row slides the mark itself once the next tab is lit.
      if (mark) {
        mark.element.style.transition = '';
      }
      if (!page) {
        return;
      }
      const sign = isForward ? -1 : 1;
      // Dimmed, not gone: on a slow connection it is all there is to see.
      travel(page, {
        x: `${sign * leaveShift * 100}vw`,
        opacity: dimmed,
        duration: motion.exit,
      });
      let timer = 0;
      let arrived: HTMLElement | null = null;

      const onArrive = () => {
        window.clearTimeout(timer);
        clear(page);
        // Asked again: the next page may bring a layout of its own.
        arrived = findPage();
        if (!arrived) {
          endMove?.();
          return;
        }
        Object.assign(arrived.style, {
          transition: 'none',
          transform: `translateX(${-sign * arriveShift * 100}vw)`,
          opacity: '0',
        });
        arrived.getBoundingClientRect();
        travel(arrived, { x: '0px', opacity: 1, duration: motion.enter });
        timer = window.setTimeout(() => endMove?.(), motion.enter);
      };
      const onError = (error: Error & { cancelled?: boolean }) => {
        if (!error.cancelled) {
          endMove?.();
        }
      };

      endMove = () => {
        endMove = undefined;
        window.clearTimeout(timer);
        events.off('routeChangeComplete', onArrive);
        events.off('routeChangeError', onError);
        clear(page);
        if (arrived) {
          clear(arrived);
        }
      };
      timer = window.setTimeout(() => endMove?.(), holdLimit);
      events.on('routeChangeComplete', onArrive);
      events.on('routeChangeError', onError);
    },
  };
};
