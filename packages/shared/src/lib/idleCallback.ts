const hasIdleCallback = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.requestIdleCallback === 'function';

export const requestIdleCallback = (
  callback: IdleRequestCallback,
  options?: IdleRequestOptions,
): number => {
  if (hasIdleCallback()) {
    return window.requestIdleCallback(callback, options);
  }

  const start = Date.now();

  return setTimeout(() => {
    callback({
      didTimeout: false,
      timeRemaining: () => Math.max(0, 50 - (Date.now() - start)),
    });
  }, 1) as unknown as number;
};

export const cancelIdleCallback = (handle: number): void => {
  if (hasIdleCallback()) {
    window.cancelIdleCallback(handle);
    return;
  }

  clearTimeout(handle);
};
