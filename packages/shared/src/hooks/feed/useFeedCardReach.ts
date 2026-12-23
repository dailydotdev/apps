import { useCallback, useEffect, useRef, useState } from 'react';
import { observe } from 'react-intersection-observer';

// Half a rail each way: an arrow click or a swipe starts the next page's cards
// mounting as soon as the rail moves, well before they are in it.
const REACH_MARGIN = '0px 50%';

interface UseFeedCardReach {
  isReached: boolean;
  reachRef: (node?: Element | null) => void;
}

/**
 * A rail card past its first page waits until it is about to scroll into the
 * rail, then stays. The rail clips its overflow, so the rail is the root: in
 * the viewport's terms a clipped card is never near.
 */
export const useFeedCardReach = (isDeferred: boolean): UseFeedCardReach => {
  const [isReached, setIsReached] = useState(!isDeferred);
  const stopRef = useRef<() => void>(undefined);

  useEffect(() => {
    if (!isDeferred) {
      setIsReached(true);
    }
  }, [isDeferred]);

  useEffect(() => () => stopRef.current?.(), []);

  const reachRef = useCallback((node?: Element | null) => {
    stopRef.current?.();
    stopRef.current = undefined;
    if (!node) {
      return;
    }
    stopRef.current = observe(
      node,
      (isNear) => {
        if (isNear) {
          stopRef.current?.();
          stopRef.current = undefined;
          setIsReached(true);
        }
      },
      { root: node.parentElement, rootMargin: REACH_MARGIN },
      true,
    );
  }, []);

  return { isReached: isReached || !isDeferred, reachRef };
};
