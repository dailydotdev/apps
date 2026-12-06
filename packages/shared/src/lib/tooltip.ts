import { isTesting } from './constants';

export const isTouchDevice = (): boolean => {
  if (typeof window === 'undefined') {
    return false;
  }

  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
};

export const getShouldLoadTooltip = (): boolean =>
  !isTouchDevice() && !isTesting;
