import type { RefObject } from 'react';
import { useEffect, useRef } from 'react';
import { usePrefersReducedMotion } from '../../../hooks/usePrefersReducedMotion';

/** Loads after the page, which looks the same until the Agents start moving. */
export const useTeamMotion = (): RefObject<HTMLImageElement | null> => {
  const ref = useRef<HTMLImageElement>(null);
  const isReduced = usePrefersReducedMotion();

  useEffect(() => {
    if (isReduced) {
      return undefined;
    }

    let stop: (() => void) | undefined;
    let isGone = false;
    import(/* webpackChunkName: "teamMotion" */ '../teamMotion')
      .then(({ startTeamMotion }) => {
        if (!isGone && ref.current) {
          stop = startTeamMotion(ref.current);
        }
      })
      // Without it they just stand still
      .catch(() => {});

    return () => {
      isGone = true;
      stop?.();
    };
  }, [isReduced]);

  return ref;
};
