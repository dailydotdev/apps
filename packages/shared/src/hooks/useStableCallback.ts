import { useCallback, useInsertionEffect, useRef } from 'react';

/**
 * A function whose identity never changes and that runs the callback of the
 * latest committed render. For event handlers only: called while rendering,
 * it would run the previous render's callback.
 */
export const useStableCallback = <TArgs extends unknown[], TResult>(
  callback: (...args: TArgs) => TResult,
): ((...args: TArgs) => TResult) => {
  const latest = useRef(callback);

  useInsertionEffect(() => {
    latest.current = callback;
  });

  return useCallback((...args: TArgs) => latest.current(...args), []);
};
