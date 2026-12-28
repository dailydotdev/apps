import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useIsPhone } from '../../hooks/useViewSize';
import { useIsStandaloneApp } from '../../hooks/utils/useIsStandaloneApp';
import { playHaptic } from '../../lib/nativeBridge';
import { swipe } from './constants';
import { hasOpenLayer } from './readingStore';
import type { RowItem } from './ShellRow';

// Chrome and fields answer a finger themselves.
const ownTouchSelector =
  '.shell-block, .shell-cluster, [data-shell-row], input, textarea, select, [contenteditable="true"], video, iframe';

const scrollsSideways = (element: Element): boolean =>
  element.scrollWidth > element.clientWidth &&
  ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);

const isTakenTouch = (target: EventTarget | null): boolean => {
  if (!(target instanceof Element) || target.closest(ownTouchSelector)) {
    return true;
  }
  for (
    let node: Element | null = target;
    node && node !== document.body;
    node = node.parentElement
  ) {
    if (scrollsSideways(node)) {
      return true;
    }
  }
  return false;
};

// A sideways swipe on the page moves to the segment next to the lit one, the
// way a tap on it would. Only in the installed app: in a browser tab the
// gesture is the browser's.
export const useSegmentSwipe = (items: RowItem[]): void => {
  const router = useRouter();
  const isPhone = useIsPhone();
  const isApp = useIsStandaloneApp();
  const latest = useRef({ items, router });
  latest.current = { items, router };
  const isEnabled = isPhone && isApp;

  useEffect(() => {
    if (!isEnabled) {
      return undefined;
    }

    let start: { x: number; y: number; at: number } | null = null;
    let isSideways = false;
    // Tabs inside the page that swipe too (Happening now's channels) keep the
    // gesture until it runs past their first or last one.
    let innerTabs: { isFirst: boolean; isLast: boolean } | null = null;
    let last = { x: 0, y: 0 };

    const reset = () => {
      start = null;
      isSideways = false;
    };

    const onTouchStart = (event: TouchEvent) => {
      reset();
      const [touch] = Array.from(event.touches);
      // The edges are the system's back and forward gestures.
      const isAtEdge =
        touch.clientX < swipe.edge ||
        touch.clientX > window.innerWidth - swipe.edge;
      if (
        event.touches.length !== 1 ||
        isAtEdge ||
        hasOpenLayer() ||
        isTakenTouch(event.target)
      ) {
        return;
      }
      const inner = (event.target as Element).closest<HTMLElement>(
        '[data-swipe-tabs]',
      );
      innerTabs = inner && {
        isFirst: inner.dataset.swipeFirst === 'true',
        isLast: inner.dataset.swipeLast === 'true',
      };
      start = { x: touch.clientX, y: touch.clientY, at: event.timeStamp };
      last = { x: touch.clientX, y: touch.clientY };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (!start) {
        return;
      }
      if (event.touches.length !== 1) {
        reset();
        return;
      }
      last = { x: event.touches[0].clientX, y: event.touches[0].clientY };
      const absX = Math.abs(last.x - start.x);
      const absY = Math.abs(last.y - start.y);
      if (isSideways || Math.max(absX, absY) < swipe.lockDistance) {
        return;
      }
      // The first movement picks the axis, as in TabContainer.
      if (absY >= absX) {
        reset();
        return;
      }
      isSideways = true;
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (!start || !isSideways) {
        reset();
        return;
      }
      const deltaX = last.x - start.x;
      const absX = Math.abs(deltaX);
      const absY = Math.abs(last.y - start.y);
      const velocity = absX / Math.max(1, event.timeStamp - start.at);
      reset();

      const isFastEnough =
        velocity > swipe.velocity && absX > swipe.velocityDistance;
      if (
        absX <= swipe.coneRatio * absY ||
        (absX <= swipe.commitDistance && !isFastEnough) ||
        hasOpenLayer()
      ) {
        return;
      }

      const isForward = deltaX < 0;
      if (innerTabs && !(isForward ? innerTabs.isLast : innerTabs.isFirst)) {
        return;
      }

      const { items: segments, router: currentRouter } = latest.current;
      const lit = segments.findIndex((item) => item.active);
      const next = segments[lit + (isForward ? 1 : -1)];
      if (lit === -1 || !next?.href) {
        return;
      }

      playHaptic();
      next.onClick?.();
      if (next.replace) {
        currentRouter.replace(next.href);
      } else {
        currentRouter.push(next.href);
      }
    };

    const options = { passive: true };
    document.addEventListener('touchstart', onTouchStart, options);
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', reset, options);

    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', reset);
    };
  }, [isEnabled]);
};
