import { getCookies } from './cookie';
import { isIOSNative } from './func';

export enum WebKitMessageHandlers {
  NativeAuth = 'native-auth',
  SessionHandoff = 'session-handoff',
  SessionHandoffDone = 'session-handoff-done',
  UpdateUserId = 'update-user-id',
  TrackEvent = 'track-event',

  PushState = 'push-state',
  PushUserId = 'push-user-id',
  PushSubscribe = 'push-subscribe',
  PushUnsubscribe = 'push-unsubscribe',

  IAPProductList = 'iap-product-list',
  IAPSubscriptionManage = 'iap-subscription-manage',
  IAPSubscriptionRequest = 'iap-subscription-request',
  IAPSetAppAccountToken = 'iap-set-app-account-token',

  IAPCoresPurchase = 'iap-cores-purchase',

  AppIconGet = 'app-icon-get',
  AppIconSet = 'app-icon-set',

  Haptic = 'haptic',
  StatusBar = 'status-bar',
  NavState = 'nav-state',
  Reading = 'reading',
  BriefAudio = 'brief-audio',

  RequestTracking = 'request-tracking',

  ReviewRequest = 'review-request',
  ReviewOpenStore = 'review-open-store',
}

type IOSWebkitGlobal = typeof globalThis & {
  webkit?: {
    messageHandlers?: Partial<
      Record<WebKitMessageHandlers, { postMessage: (payload: unknown) => void }>
    >;
  };
};

export const messageHandlerExists = (handler: WebKitMessageHandlers): boolean =>
  isIOSNative() &&
  !!(globalThis as IOSWebkitGlobal)?.webkit?.messageHandlers?.[handler];

export const iOSSupportsPlusPurchase = (): boolean =>
  isIOSNative() &&
  messageHandlerExists(WebKitMessageHandlers.IAPSubscriptionRequest);

export const iOSSupportsCoresPurchase = (): boolean =>
  isIOSNative() && messageHandlerExists(WebKitMessageHandlers.IAPCoresPurchase);

export const iOSSupportsAppIconChange = (): boolean =>
  isIOSNative() &&
  messageHandlerExists(WebKitMessageHandlers.AppIconGet) &&
  messageHandlerExists(WebKitMessageHandlers.AppIconSet);

export const postWebKitMessage = <T = unknown>(
  handler: WebKitMessageHandlers,
  payload: T,
): void => {
  const webkitGlobal = globalThis as IOSWebkitGlobal;

  if (!isIOSNative()) {
    throw new Error('sendMessage is only available on iOS');
  }

  if (!messageHandlerExists(handler)) {
    throw new Error(`Message handler ${handler} does not exist`);
  }

  const messageHandler = webkitGlobal.webkit?.messageHandlers?.[handler];

  if (!messageHandler) {
    throw new Error(`Message handler ${handler} does not exist`);
  }

  messageHandler.postMessage(payload);
};

export const requestIOSTracking = (): void => {
  if (!messageHandlerExists(WebKitMessageHandlers.RequestTracking)) {
    return;
  }

  postWebKitMessage(WebKitMessageHandlers.RequestTracking, null);
};

// The event the iOS app sends when the reader answers the tracking prompt or
// changes the answer in Settings
export const IOS_TRACKING_STATUS_EVENT = 'tracking-status';

// The iOS app sets it on .daily.dev before a page loads, to its App Tracking
// Transparency status: authorized, denied or not-determined. daily-api reads it
// too (src/common/adTracking.ts), so the name and values are a contract.
export const IOS_TRACKING_COOKIE = 'ios_tracking';
const IOS_TRACKING_ALLOWED = 'authorized';

// The user agent rather than isIOSNative: the app adds the class that one looks
// for when the document ends, which can be after the first render
const isIOSApp = (): boolean =>
  /\bPWAShell\b/.test(globalThis.navigator?.userAgent ?? '');

const getIOSTrackingStatus = (): string | undefined =>
  getCookies([IOS_TRACKING_COOKIE])?.[IOS_TRACKING_COOKIE];

/** Apps that report the status also keep ad SDKs to it themselves. */
export const iOSReportsTracking = (): boolean => !!getIOSTrackingStatus();

/**
 * Whether ad platforms may get data about this reader. In the iOS app that
 * takes Apple's tracking permission, and an app too old to report it counts as
 * not allowed. Everywhere else marketing consent alone decides.
 */
export const isAdTrackingAllowed = (): boolean => {
  // Also covers the app's article view, which has the cookie but not the user
  // agent
  const status = getIOSTrackingStatus();

  return status ? status === IOS_TRACKING_ALLOWED : !isIOSApp();
};

// Both review handlers ship together in iOS 1.26, so one check covers the
// native rating pop-up and the App Store's write-a-review screen.
export const iOSSupportsReview = (): boolean =>
  messageHandlerExists(WebKitMessageHandlers.ReviewRequest) &&
  messageHandlerExists(WebKitMessageHandlers.ReviewOpenStore);

// Asks iOS for StoreKit's rating pop-up. Apple decides whether anything shows
// (at most three times a year per app) and never reports back, and the app
// keeps its own 120-day cooldown, so callers must not depend on the result.
export const requestIOSReview = (): boolean => {
  if (!iOSSupportsReview()) {
    return false;
  }

  postWebKitMessage(WebKitMessageHandlers.ReviewRequest, null);
  return true;
};

// Opens the App Store's write-a-review screen. Unlike the pop-up this always
// works, so it is the CTA behind every review ask.
export const openIOSWriteReview = (): boolean => {
  if (!iOSSupportsReview()) {
    return false;
  }

  postWebKitMessage(WebKitMessageHandlers.ReviewOpenStore, null);
  return true;
};
