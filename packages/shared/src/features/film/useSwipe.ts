import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { swipe } from '../../components/shell/constants';
import { isPageZoomed } from '../../lib/func';

/** How far the words follow a finger. */
const follows = 0.45;

/**
 * Left for the next story, right for the one before. Up and down stay free for
 * the text and the page around the film.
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
    let isSideways = false;

    const drag = (distance?: number) => {
      stage.toggleAttribute('data-dragging', distance !== undefined);
      stage.style.setProperty(
        '--film-drag',
        `${Math.round((distance ?? 0) * follows)}px`,
      );
    };
    const reset = () => {
      if (isSideways) {
        drag();
      }
      from = undefined;
      isSideways = false;
    };
    const onTouchStart = (event: TouchEvent) => {
      reset();
      const [touch] = Array.from(event.touches);
      // The edges are the system's back and forward gestures.
      const isAtEdge =
        touch.clientX < swipe.edge ||
        touch.clientX > window.innerWidth - swipe.edge;

      if (event.touches.length === 1 && !isAtEdge && !isPageZoomed()) {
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

      if (!isSideways) {
        if (Math.max(Math.abs(down), Math.abs(across)) < swipe.lockDistance) {
          return;
        }
        if (Math.abs(down) >= Math.abs(across)) {
          reset();
          return;
        }
        isSideways = true;
      }
      drag(across);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (!from || !isSideways) {
        reset();
        return;
      }
      const across = event.changedTouches[0].clientX - from.x;
      const speed = Math.abs(across) / Math.max(1, event.timeStamp - from.at);
      const isFast =
        speed > swipe.velocity && Math.abs(across) > swipe.velocityDistance;
      reset();

      if (Math.abs(across) > swipe.commitDistance || isFast) {
        latest.current(across < 0 ? 'next' : 'previous');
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
