import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthContext } from '../contexts/AuthContext';
import { WebKitMessageHandlers } from '../lib/ios';
import { isIOSNative } from '../lib/func';
import {
  HapticStyle,
  playHaptic,
  postNativeMessage,
  setNativeHandlers,
} from '../lib/nativeBridge';
import { refreshPage, refreshShell } from '../components/shell/shellRefresh';
import {
  hasOpenLayer,
  isReadingOpen,
  requestReadingClose,
} from '../components/shell/readingStore';
import {
  isRootView,
  owningRoot,
  ShellRoot,
} from '../components/shell/shellNav';
import { revealShell } from '../components/shell/useShellScroll';
import { THIRTY_MINUTES } from '../lib/time';
import { useReadingStreak } from './streaks/useReadingStreak';
import { useRefreshUnreadCount } from './useRefreshUnreadCount';

// Away this long, a member comes back to new posts instead of their place.
export const FEED_REFRESH_AFTER = THIRTY_MINUTES;

// What a back press closes before history moves: the reading drawer, then
// the top-most sheet, menu or dialog.
export const closeTopLayer = (): boolean => {
  if (requestReadingClose()) {
    return true;
  }

  if (!hasOpenLayer()) {
    return false;
  }

  (document.activeElement ?? document.body).dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Escape',
      bubbles: true,
      cancelable: true,
    }),
  );
  return true;
};

// The web side of the wrappers' contract: what they call on the page
// (refresh, back), and what the page tells them (where it is, and a light
// impact when the streak goes up). Silent until a wrapper takes the message.
export const useNativeBridge = (): void => {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isAndroidApp } = useAuthContext();
  const { streak, isStreaksEnabled } = useReadingStreak();
  const lastStreak = useRef<number>(undefined);
  const [inWrapper, setInWrapper] = useState(false);
  const refreshUnreadCount = useRefreshUnreadCount();

  useEffect(() => {
    setInWrapper(isAndroidApp || isIOSNative());
  }, [isAndroidApp]);

  useEffect(() => {
    if (!inWrapper) {
      return undefined;
    }
    setNativeHandlers({
      refresh: () =>
        Promise.all([refreshPage(queryClient), refreshUnreadCount()]).then(
          () => true,
        ),
      back: closeTopLayer,
    });
    return () => setNativeHandlers(null);
  }, [inWrapper, queryClient, refreshUnreadCount]);

  useEffect(() => {
    if (!inWrapper) {
      return undefined;
    }
    let hiddenAt: number | undefined;
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        return;
      }
      const isStale =
        hiddenAt !== undefined && Date.now() - hiddenAt >= FEED_REFRESH_AFTER;
      hiddenAt = undefined;
      if (
        !isStale ||
        !isRootView(owningRoot(router.pathname), router.pathname) ||
        isReadingOpen() ||
        hasOpenLayer()
      ) {
        return;
      }
      revealShell();
      window.scrollTo({ top: 0 });
      refreshShell(queryClient);
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () =>
      document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [inWrapper, queryClient, router.pathname]);

  useEffect(() => {
    if (!inWrapper) {
      return;
    }
    const root = owningRoot(router.pathname);
    postNativeMessage(WebKitMessageHandlers.NavState, {
      path: router.asPath.split(/[?#]/)[0],
      isRoot: isRootView(root, router.pathname),
      isHome: root === ShellRoot.Home && isRootView(root, router.pathname),
    });
  }, [inWrapper, router.asPath, router.pathname]);

  const current = isStreaksEnabled ? streak?.current : undefined;
  useEffect(() => {
    if (!inWrapper || current === undefined) {
      return;
    }
    if (lastStreak.current !== undefined && current > lastStreak.current) {
      playHaptic(HapticStyle.Success);
    }
    lastStreak.current = current;
  }, [inWrapper, current]);
};
