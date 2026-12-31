import { useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import { useIsPhone } from '../../hooks/useViewSize';
import { useIsStandaloneApp } from '../../hooks/utils/useIsStandaloneApp';
import { isPageZoomed } from '../../lib/func';
import { playHaptic } from '../../lib/nativeBridge';
import { swipe } from './constants';
import { hasOpenLayer } from './readingStore';
import type { SegmentDrag } from './segmentDrag';
import { startSegmentDrag } from './segmentDrag';
import type { RowItem } from './ShellRow';
import { revealShell } from './useShellScroll';

// Chrome and fields answer a finger themselves.
const ownTouchSelector =
  '.shell-block, .shell-cluster, .shell-field, [role="alert"], [data-shell-row], [data-own-swipe], input, textarea, select, [contenteditable="true"], video, iframe';

// On the page while leaving it would drop what the member typed or changed (a
// tuned feed, a complaint and its answer).
const keepsPageSelector = '[data-keeps-page]';

const isPageKept = (): boolean =>
  hasOpenLayer() || !!document.querySelector(keepsPageSelector);

const scrollsSideways = (element: Element): boolean =>
  element.scrollWidth > element.clientWidth &&
  ['auto', 'scroll'].includes(getComputedStyle(element).overflowX);

const isInSidewaysScroller = (target: Element): boolean => {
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
    let last = { x: 0, y: 0 };
    let headedTo: string | null = null;
    let drag: SegmentDrag | null = null;

    // A custom default feed lights For you as well; the feed on screen is the
    // later of the two. A swipe made while the last one still loads goes on
    // from where that one is headed.
    const findLit = (): number => {
      const { items: segments } = latest.current;
      const headed = segments.findIndex((item) => item.key === headedTo);
      return headed === -1
        ? segments.map((item) => !!item.active).lastIndexOf(true)
        : headed;
    };

    const onRouteSettled = () => {
      headedTo = null;
    };

    const reset = () => {
      drag?.cancel();
      drag = null;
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
        isPageZoomed() ||
        isPageKept() ||
        !(event.target instanceof Element) ||
        event.target.closest(ownTouchSelector)
      ) {
        return;
      }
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
      if (isSideways) {
        drag?.move(last.x - start.x);
        return;
      }
      if (Math.max(absX, absY) < swipe.lockDistance) {
        return;
      }
      // The first movement picks the axis, as in TabContainer.
      if (absY >= absX || isInSidewaysScroller(event.target as Element)) {
        reset();
        return;
      }
      isSideways = true;
      const lit = findLit();
      if (lit !== -1) {
        // Down the page the tabs are away; a swipe between them shows them.
        revealShell();
        drag = startSegmentDrag(lit, latest.current.items.length);
      }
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

      const isFastEnough =
        velocity > swipe.velocity && absX > swipe.velocityDistance;
      if (
        absX <= swipe.coneRatio * absY ||
        (absX <= swipe.commitDistance && !isFastEnough) ||
        isPageKept() ||
        document.getSelection()?.isCollapsed === false
      ) {
        reset();
        return;
      }

      const isForward = deltaX < 0;
      const { items: segments, router: currentRouter } = latest.current;
      const lit = findLit();
      const next = segments[lit + (isForward ? 1 : -1)];
      if (lit === -1 || !next?.href) {
        reset();
        return;
      }

      drag?.commit(isForward, currentRouter.events);
      drag = null;
      reset();
      headedTo = next.key;
      playHaptic();
      next.onClick?.();
      if (next.replace) {
        currentRouter.replace(next.href);
      } else {
        currentRouter.push(next.href);
      }
    };

    // A route cut short by the next swipe errors as cancelled: still headed.
    const onRouteError = (error: Error & { cancelled?: boolean }) => {
      if (!error.cancelled) {
        onRouteSettled();
      }
    };

    const { events } = latest.current.router;
    events.on('routeChangeComplete', onRouteSettled);
    events.on('routeChangeError', onRouteError);

    const options = { passive: true };
    document.addEventListener('touchstart', onTouchStart, options);
    document.addEventListener('touchmove', onTouchMove, options);
    document.addEventListener('touchend', onTouchEnd, options);
    document.addEventListener('touchcancel', reset, options);

    return () => {
      reset();
      events.off('routeChangeComplete', onRouteSettled);
      events.off('routeChangeError', onRouteError);
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', reset);
    };
  }, [isEnabled]);
};
