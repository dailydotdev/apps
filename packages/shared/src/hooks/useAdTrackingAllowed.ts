import { useSyncExternalStore } from 'react';
import { IOS_TRACKING_STATUS_EVENT, isAdTrackingAllowed } from '../lib/ios';

const subscribe = (onChange: () => void): (() => void) => {
  globalThis.addEventListener(IOS_TRACKING_STATUS_EVENT, onChange);

  return () =>
    globalThis.removeEventListener(IOS_TRACKING_STATUS_EVENT, onChange);
};

export const useAdTrackingAllowed = (): boolean =>
  useSyncExternalStore(subscribe, isAdTrackingAllowed, () => false);
