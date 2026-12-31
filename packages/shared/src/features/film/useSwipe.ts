import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { swipe } from '../../components/shell/constants';
import { isPageZoomed } from '../../lib/func';

/** How far the words follow a finger. */
const follows = 0.45;

const isScroller = (target: EventTarget | null): boolean => {
  const text = target instanceof Element && target.closest('[data-reading]');

  return !!text && text.scrollHeight > text.clientHeight;
};

/**
 * Up for the next story, down for the one before. Sideways stays free for the
 * page around the film.
 */
export const useSwipe = (
  ref: RefObject<HTMLElement | null>,
  onSwipe: (direction: 'next' | 'previous') => void,
): void => {
  const latest = useRef(onSwipe);
  latest.current = onSwipe;

  useEffect(() => {
    const stage = ref.current;

    if (!stage) {
      return undefined;
    }

    let from: { x: number; y: number; at: number } | undefined;
    let isUpright = false;

    const drag = (distance?: number) => {
      stage.toggleAttribute('data-dragging', distance !== undefined);
      stage.style.setProperty(
        '--film-drag',
        `${Math.round((distance ?? 0) * follows)}px`,
      );
    };
    const reset = () => {
      if (isUpright) {
        drag();
      }
      from = undefined;
      isUpright = false;
    };
    const onTouchStart = (event: TouchEvent) => {
      reset();
      const [touch] = Array.from(event.touches);

      if (
        event.touches.length === 1 &&
        !isPageZoomed() &&
        !isScroller(event.target)
      ) {
        from = { x: touch.clientX, y: touch.clientY, at: event.timeStamp };
      }
    };
    const onTouchMove = (event: TouchEvent) => {
      if (!from || event.touches.length !== 1) {
        reset();
        return;
      }
      const down = event.touches[0].clientY - from.y;
      const across = event.touches[0].clientX - from.x;

      if (!isUpright) {
        if (Math.max(Math.abs(down), Math.abs(across)) < swipe.lockDistance) {
          return;
        }
        if (Math.abs(across) >= Math.abs(down)) {
          reset();
          return;
        }
        isUpright = true;
      }
      drag(down);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!from || !isUpright) {
        reset();
        return;
      }
      const down = event.changedTouches[0].clientY - from.y;
      const speed = Math.abs(down) / Math.max(1, event.timeStamp - from.at);
      const isFast =
        speed > swipe.velocity && Math.abs(down) > swipe.velocityDistance;
      reset();

      if (Math.abs(down) > swipe.commitDistance || isFast) {
        latest.current(down < 0 ? 'next' : 'previous');
      }
    };

    stage.addEventListener('touchstart', onTouchStart, { passive: true });
    stage.addEventListener('touchmove', onTouchMove, { passive: true });
    stage.addEventListener('touchend', onTouchEnd, { passive: true });
    stage.addEventListener('touchcancel', reset, { passive: true });

    return () => {
      stage.removeEventListener('touchstart', onTouchStart);
      stage.removeEventListener('touchmove', onTouchMove);
      stage.removeEventListener('touchend', onTouchEnd);
      stage.removeEventListener('touchcancel', reset);
    };
  }, [ref]);
};
