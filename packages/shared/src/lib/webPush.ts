import type OneSignal from 'react-onesignal';
import { syncWebPushSubscription } from '../graphql/notifications';
import { storageWrapper } from './storageWrapper';

export const webPushSyncStorageKey = 'web-push-subscription-synced';

const movedPushStorageKey = 'android-app-push-moved';
const pushScope = '/push/onesignal/';
const stepTimeoutMs = 5000;

export const initOneSignal = async (): Promise<typeof OneSignal> => {
  const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
  if (!appId) {
    throw new Error('NEXT_PUBLIC_ONESIGNAL_APP_ID is required');
  }

  const oneSignal = (await import('react-onesignal')).default;
  await oneSignal.init({
    appId,
    serviceWorkerParam: { scope: pushScope },
    serviceWorkerPath: `${pushScope}OneSignalSDKWorker.js`,
  });

  return oneSignal;
};

// One step that hangs or fails must not hold the member back.
const attempt = async (step: () => Promise<unknown>): Promise<void> => {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    step().catch(() => undefined),
    new Promise((resolve) => {
      timeout = setTimeout(resolve, stepTimeoutMs);
    }),
  ]);
  clearTimeout(timeout);
};

const getPushSubscription = async (): Promise<PushSubscription | null> => {
  try {
    const registration =
      await navigator.serviceWorker?.getRegistration(pushScope);
    return (await registration?.pushManager.getSubscription()) ?? null;
  } catch {
    return null;
  }
};

/**
 * Turns this browser's push off, because the Android app takes over, and
 * answers whether it was on. The browser may already have lost the permission
 * it had through the old app, so what we stored counts too, and it is
 * remembered: a member who comes back after an unfinished try still gets push
 * in the app.
 */
export const moveWebPushToApp = async (): Promise<boolean> => {
  const hadPush =
    !!(await getPushSubscription()) ||
    !!storageWrapper.getItem(webPushSyncStorageKey) ||
    !!storageWrapper.getItem(movedPushStorageKey);
  if (!hadPush) {
    return false;
  }

  storageWrapper.setItem(movedPushStorageKey, '1');
  await Promise.all([
    attempt(async () => {
      const oneSignal = await initOneSignal();
      await oneSignal.User.PushSubscription.optOut();
    }),
    attempt(() =>
      syncWebPushSubscription({
        origin: window.location.origin,
        optedIn: false,
      }),
    ),
  ]);
  // Whatever became of the calls above, nothing arrives here anymore.
  await attempt(async () => (await getPushSubscription())?.unsubscribe());
  storageWrapper.removeItem(webPushSyncStorageKey);

  return true;
};
