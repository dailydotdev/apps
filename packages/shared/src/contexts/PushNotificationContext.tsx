import type { ReactElement } from 'react';
import React, {
  useEffect,
  createContext,
  useCallback,
  useContext,
  useState,
  useRef,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type OneSignal from 'react-onesignal';
import type { NotificationPromptSource } from '../lib/log';
import { LogEvent } from '../lib/log';
import {
  checkIsExtension,
  disabledRefetch,
  isIOSNative,
  promisifyEventListener,
} from '../lib/func';
import { useAuthContext } from './AuthContext';
import { generateQueryKey, RequestKey } from '../lib/query';
import { isTesting } from '../lib/constants';
import { useLogContext } from './LogContext';
import { postWebKitMessage, WebKitMessageHandlers } from '../lib/ios';
import { syncWebPushSubscription } from '../graphql/notifications';
import { storageWrapper } from '../lib/storageWrapper';
import { ApiError, getApiError } from '../graphql/common';
import type { ApiErrorResult } from '../graphql/common';

export interface PushNotificationsContextData {
  isPushSupported: boolean;
  isInitialized: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  shouldOpenPopup: () => boolean;
  subscribe: (source: NotificationPromptSource) => Promise<boolean>;
  unsubscribe: (source: NotificationPromptSource) => Promise<void>;
}

export const PushNotificationsContext =
  createContext<PushNotificationsContextData>({
    isPushSupported: false,
    isInitialized: true,
    isSubscribed: false,
    isLoading: false,
    shouldOpenPopup: () => true,
    subscribe: async () => false,
    unsubscribe: async () => undefined,
  });

interface PushNotificationContextProviderProps {
  children: ReactElement;
}

type ChangeEventHandler = Parameters<
  typeof OneSignal.Notifications.addEventListener<'permissionChange'>
>[1];

type PushSubscriptionChangeHandler = Parameters<
  typeof OneSignal.User.PushSubscription.addEventListener
>[1];

type WebPushSubscriptionState = {
  subscriptionId?: string | null;
  optedIn?: boolean;
};

const webPushSyncStorageKey = 'web-push-subscription-synced';
// Mirrors the API's `z.uuid()` check (RFC 4122 version and variant nibbles).
const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const networkErrorMessages = new Set([
  'Failed to fetch', // Chromium
  'Load failed', // Safari
  'NetworkError when attempting to fetch resource.', // Firefox
]);

// OneSignal hands out temporary `local-<uuid>` ids until the subscription is
// registered on its servers. The API only accepts real UUIDs, so we wait for
// the `change` event that carries the final id instead of failing validation.
export const getSyncableSubscriptionId = (
  subscriptionId?: string | null,
): string | undefined =>
  subscriptionId && uuidPattern.test(subscriptionId)
    ? subscriptionId
    : undefined;

// Errors that are expected and not actionable from the client: the session
// ended (UNAUTHENTICATED) or the network dropped. The sync is retried on the
// next page load because the synced marker is not stored.
const isExpectedSyncError = (err: unknown): boolean => {
  if (err instanceof TypeError && networkErrorMessages.has(err.message)) {
    return true;
  }

  return !!getApiError(err as ApiErrorResult, ApiError.Unauthenticated);
};
const nativePushStateTimeoutMs = 5000;
// Long enough to read and answer the iOS alert.
export const nativePushSubscribeTimeoutMs = 60000;

function OneSignalSubProvider({
  children,
}: PushNotificationContextProviderProps): ReactElement {
  const [isSubscribed, setIsSubscribed] = useState(false);
  const optInPromiseRef = useRef<Promise<boolean>>(undefined);
  // OneSignal can re-emit `permissionChange` on every focus when it cannot
  // persist its state (e.g. IndexedDB blocked), and opt-in then fails with
  // "Missing app ID" each time. Stop retrying and logging after the first
  // failure in this page session.
  const permissionChangeFailedRef = useRef(false);
  const { user } = useAuthContext();
  const { logEvent } = useLogContext();

  const isEnabled = !!user && !isTesting;

  const key = generateQueryKey(RequestKey.OneSignal, user);
  const client = useQueryClient();
  const {
    data: OneSignalCache,
    isFetched,
    isLoading,
    isSuccess,
  } = useQuery<typeof OneSignal>({
    queryKey: key,

    queryFn: async () => {
      if (!user) {
        throw new Error('Cannot initialize OneSignal push without user');
      }

      const appId = process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID;
      if (!appId) {
        throw new Error('NEXT_PUBLIC_ONESIGNAL_APP_ID is required');
      }

      const osr = client.getQueryData<typeof OneSignal>(key);

      if (osr) {
        return osr;
      }

      const OneSignalImport = (await import('react-onesignal')).default;

      await OneSignalImport.init({
        appId,
        serviceWorkerParam: { scope: '/push/onesignal/' },
        serviceWorkerPath: '/push/onesignal/OneSignalSDKWorker.js',
      });

      await OneSignalImport.login(user.id);

      return OneSignalImport;
    },
    enabled: isEnabled,
    ...disabledRefetch,
  });

  const isPushSupported = OneSignalCache?.Notifications.isPushSupported();

  const syncCurrentWebPushSubscription = useCallback(
    async (
      state?: WebPushSubscriptionState,
      { force = false }: { force?: boolean } = {},
    ) => {
      if (!OneSignalCache || !user) {
        return;
      }

      const subscriptionId = getSyncableSubscriptionId(
        state?.subscriptionId ?? OneSignalCache.User.PushSubscription.id,
      );
      const optedIn =
        state?.optedIn ?? OneSignalCache.User.PushSubscription.optedIn ?? false;
      const marker =
        optedIn && subscriptionId ? `${user.id}:${subscriptionId}` : undefined;

      if (!optedIn || force) {
        storageWrapper.removeItem(webPushSyncStorageKey);
      }

      if (marker && storageWrapper.getItem(webPushSyncStorageKey) === marker) {
        return;
      }

      try {
        await syncWebPushSubscription({
          subscriptionId,
          origin: globalThis.location?.origin,
          optedIn,
        });

        if (marker) {
          storageWrapper.setItem(webPushSyncStorageKey, marker);
        }
      } catch (err) {
        if (isExpectedSyncError(err)) {
          return;
        }

        logEvent({
          event_name: LogEvent.GlobalError,
          extra: JSON.stringify({
            origin: 'web_push_subscription_sync',
            error: err instanceof Error ? err.message : 'unknown',
          }),
        });
      }
    },
    [OneSignalCache, logEvent, user],
  );

  const optIn = useCallback((): Promise<boolean> => {
    if (!OneSignalCache) {
      return Promise.resolve(false);
    }

    if (!optInPromiseRef.current) {
      optInPromiseRef.current = (async () => {
        await OneSignalCache.User.PushSubscription.optIn();
        const subscribed = !!OneSignalCache.User.PushSubscription.optedIn;
        setIsSubscribed(subscribed);
        await syncCurrentWebPushSubscription(
          { optedIn: subscribed },
          { force: true },
        );
        return subscribed;
      })().finally(() => {
        optInPromiseRef.current = undefined;
      });
    }

    return optInPromiseRef.current;
  }, [OneSignalCache, syncCurrentWebPushSubscription]);

  const subscribe = useCallback(
    async (source: NotificationPromptSource) => {
      if (!OneSignalCache) {
        return false;
      }

      const { permission } = OneSignalCache.Notifications;
      if (!permission) {
        await OneSignalCache.Notifications.requestPermission();
      }

      if (!OneSignalCache.Notifications.permission) {
        return false;
      }

      const subscribed = await optIn();

      if (subscribed) {
        logEvent({
          event_name: LogEvent.ClickEnableNotification,
          extra: JSON.stringify({
            origin: source,
            provider: 'web',
            permission: 'granted',
            ...(permission && { existing_permission: permission }),
          }),
        });
      }

      return subscribed;
    },
    [OneSignalCache, logEvent, optIn],
  );

  const unsubscribe = useCallback(async () => {
    if (!OneSignalCache) {
      return;
    }
    await OneSignalCache.User.PushSubscription.optOut();
    await syncCurrentWebPushSubscription({ optedIn: false });
    setIsSubscribed(false);
  }, [OneSignalCache, syncCurrentWebPushSubscription]);

  useEffect(() => {
    if (!OneSignalCache) {
      return undefined;
    }

    const onChange: ChangeEventHandler = (permission) => {
      if (!permission) {
        setIsSubscribed(false);
        return;
      }

      if (
        permissionChangeFailedRef.current ||
        OneSignalCache.User.PushSubscription.optedIn
      ) {
        return;
      }

      optIn().catch((error: unknown) => {
        permissionChangeFailedRef.current = true;
        logEvent({
          event_name: LogEvent.GlobalError,
          extra: JSON.stringify({
            origin: 'web_push_permission_change',
            error: error instanceof Error ? error.message : 'unknown',
          }),
        });
      });
    };
    const onSubscriptionChange: PushSubscriptionChangeHandler = ({
      current,
    }) => {
      setIsSubscribed(!!current.optedIn);
      syncCurrentWebPushSubscription({
        subscriptionId: current.id,
        optedIn: current.optedIn,
      });
    };

    OneSignalCache.Notifications.addEventListener('permissionChange', onChange);
    OneSignalCache.User.PushSubscription.addEventListener(
      'change',
      onSubscriptionChange,
    );
    return () => {
      OneSignalCache.Notifications.removeEventListener(
        'permissionChange',
        onChange,
      );
      OneSignalCache.User.PushSubscription.removeEventListener(
        'change',
        onSubscriptionChange,
      );
    };
  }, [OneSignalCache, logEvent, optIn, syncCurrentWebPushSubscription]);

  useEffect(() => {
    setIsSubscribed(!!OneSignalCache?.User.PushSubscription.optedIn);
    if (!OneSignalCache?.User.PushSubscription.optedIn) {
      return;
    }

    syncCurrentWebPushSubscription();
  }, [OneSignalCache, syncCurrentWebPushSubscription]);

  return (
    <PushNotificationsContext.Provider
      value={{
        isInitialized: !isEnabled || isFetched,
        isLoading,
        isSubscribed,
        isPushSupported: !!(isPushSupported && isSuccess && isEnabled),
        shouldOpenPopup: () => {
          const { permission } = globalThis.Notification ?? {};
          return permission === 'denied';
        },
        subscribe,
        unsubscribe,
      }}
    >
      {children}
    </PushNotificationsContext.Provider>
  );
}

function NativeAppleSubProvider({
  children,
}: PushNotificationContextProviderProps): ReactElement {
  const client = useQueryClient();
  const { user } = useAuthContext();
  const { logEvent } = useLogContext();
  const isEnabled = !!user && !isTesting;

  const key = generateQueryKey(RequestKey.ApplePush, user);
  const {
    data: isSubscribed = false,
    isFetched,
    isLoading,
  } = useQuery<boolean>({
    queryKey: key,

    queryFn: async () => {
      if (!user) {
        throw new Error('Cannot initialize native push without user');
      }

      return new Promise<boolean>((resolve) => {
        const controller = new AbortController();
        let timeout: ReturnType<typeof setTimeout>;
        const finish = (subscribed: boolean) => {
          clearTimeout(timeout);
          controller.abort();
          resolve(subscribed);
        };
        timeout = setTimeout(() => finish(false), nativePushStateTimeoutMs);

        globalThis.addEventListener(
          'push-state',
          (event) => finish(!!(event as CustomEvent<boolean>).detail),
          { once: true, signal: controller.signal },
        );

        try {
          postWebKitMessage(WebKitMessageHandlers.PushState, null);
          postWebKitMessage(WebKitMessageHandlers.PushUserId, user.id);
        } catch {
          finish(false);
        }
      });
    },
    enabled: isEnabled,
    ...disabledRefetch,
  });

  const subscribe = useCallback(
    async (source: NotificationPromptSource) => {
      const onAnswer = (subscribed: boolean) => {
        client.setQueryData(key, subscribed);
        if (subscribed) {
          logEvent({
            event_name: LogEvent.ClickEnableNotification,
            extra: JSON.stringify({
              origin: source,
              provider: 'apple',
              permission: 'granted',
            }),
          });
        }
        return subscribed;
      };
      const promise = promisifyEventListener<boolean | null, boolean>(
        'push-subscribe',
        (event) => onAnswer(!!event?.detail),
        { timeout: { ms: nativePushSubscribeTimeoutMs, value: null } },
      );
      postWebKitMessage(WebKitMessageHandlers.PushSubscribe, null);
      const subscribed = await promise;
      if (subscribed === null) {
        globalThis.addEventListener(
          'push-subscribe',
          (event) => onAnswer(!!(event as CustomEvent<boolean>).detail),
          { once: true },
        );
      }

      return !!subscribed;
    },
    [client, key, logEvent],
  );

  const unsubscribe = useCallback(async () => {
    postWebKitMessage(WebKitMessageHandlers.PushUnsubscribe, null);
    client.setQueryData(key, false);
  }, [client, key]);

  return (
    <PushNotificationsContext.Provider
      value={{
        isInitialized: !isEnabled || isFetched,
        isLoading,
        isSubscribed,
        isPushSupported: true,
        shouldOpenPopup: () => false,
        subscribe,
        unsubscribe,
      }}
    >
      {children}
    </PushNotificationsContext.Provider>
  );
}

/**
 * This context provider should only be used in the webapp
 */
export function PushNotificationContextProvider({
  children,
}: PushNotificationContextProviderProps): ReactElement {
  const isExtension = checkIsExtension();

  if (isExtension) {
    throw new Error(
      'PushNotificationContextProvider should only be used in the webapp',
    );
  }

  if (isIOSNative()) {
    return <NativeAppleSubProvider>{children}</NativeAppleSubProvider>;
  }

  return <OneSignalSubProvider>{children}</OneSignalSubProvider>;
}

export const usePushNotificationContext = (): PushNotificationsContextData =>
  useContext(PushNotificationsContext);
