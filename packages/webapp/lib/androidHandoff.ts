import type { AppHandoff } from '@dailydotdev/shared/src/lib/betterAuth';
import { exchangeAppHandoff } from '@dailydotdev/shared/src/lib/betterAuth';
import {
  isAndroidNative,
  isPWA,
  promisifyEventListener,
} from '@dailydotdev/shared/src/lib/func';
import { WebKitMessageHandlers } from '@dailydotdev/shared/src/lib/ios';
import { postNativeMessage } from '@dailydotdev/shared/src/lib/nativeBridge';

const RETURN_PATH = '/android/session';
const ANDROID_PACKAGE = 'dev.daily';

type AndroidHandoffResult = AppHandoff & { push?: boolean };

/** What the app asks its session page to redeem. */
interface PendingSession {
  code: string;
  verifier: string;
  next?: string;
}

/**
 * The address the app waits for. The result travels in the fragment, which
 * never reaches a server or its logs.
 */
export const getAndroidReturnUrl = ({
  push,
  ...result
}: AndroidHandoffResult): string => {
  const params = new URLSearchParams({ ...result, ...(push && { push: '1' }) });

  return `${window.location.origin}${RETURN_PATH}#${params}`;
};

/**
 * The same address, for the member to tap where the browser won't leave for
 * the app by itself. It names our package, so no other app can take it.
 */
export const getAndroidReturnIntent = (
  result: AndroidHandoffResult,
): string => {
  const { protocol } = window.location;
  const address = getAndroidReturnUrl(result).replace(protocol, 'intent:');
  const scheme = protocol.replace(':', '');

  return `${address}#Intent;scheme=${scheme};package=${ANDROID_PACKAGE};end`;
};

/** A path of ours to continue to, never an address someone else chose. */
export const getSafeNextPath = (next?: string | null): string => {
  if (!next) {
    return '/';
  }

  try {
    const url = new URL(next, window.location.origin);
    return url.origin === window.location.origin
      ? // `/.//evil.com` is ours until it is read again as `//evil.com`.
        `${url.pathname.replace(/^\/+/, '/')}${url.search}`
      : '/';
  } catch {
    return '/';
  }
};

/**
 * Whether the app itself opened this page, in a browser tab. A site can link
 * here, and the app before this one was a browser window that shows any page
 * of ours, but neither looks like this.
 */
export const isOpenedByAndroidApp = (): boolean =>
  document.referrer.startsWith(`android-app://${ANDROID_PACKAGE}`) &&
  !isPWA() &&
  !isAndroidNative();

const appReplyTimeoutMs = 5000;

/**
 * Signs in with the code the app is holding, and answers where to go next. The
 * code comes from the app and never from the address: anyone can make a link
 * that would sign the member in to an account of theirs.
 */
export const redeemAndroidSession = async (): Promise<string> => {
  const reply = promisifyEventListener<
    PendingSession | null,
    PendingSession | null
  >(WebKitMessageHandlers.SessionHandoff, ({ detail }) => detail, {
    timeout: { ms: appReplyTimeoutMs, value: null },
  });
  if (!postNativeMessage(WebKitMessageHandlers.SessionHandoff, null)) {
    return '/';
  }

  const pending = await reply;
  if (!pending) {
    return '/';
  }

  const { error } = await exchangeAppHandoff(pending);
  // The app offers the move again on its next start unless it hears of it.
  postNativeMessage(WebKitMessageHandlers.SessionHandoffDone, !error);

  return getSafeNextPath(pending.next);
};
