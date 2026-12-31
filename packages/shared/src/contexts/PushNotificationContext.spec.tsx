import React from 'react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import OneSignal from 'react-onesignal';
import {
  getSyncableSubscriptionId,
  PushNotificationContextProvider,
  usePushNotificationContext,
} from './PushNotificationContext';
import { syncWebPushSubscription } from '../graphql/notifications';
import { LogEvent, NotificationPromptSource } from '../lib/log';
import { storageWrapper } from '../lib/storageWrapper';
import { isIOSNative } from '../lib/func';
import { postWebKitMessage, WebKitMessageHandlers } from '../lib/ios';

jest.mock('../lib/func', () => ({
  ...jest.requireActual('../lib/func'),
  isIOSNative: jest.fn(() => false),
}));

jest.mock('../lib/ios', () => ({
  ...jest.requireActual('../lib/ios'),
  messageHandlerExists: () => true,
  postWebKitMessage: jest.fn(),
}));

let mockUser: { id: string } | undefined = { id: 'u1' };
jest.mock('./AuthContext', () => ({
  useAuthContext: () => ({ user: mockUser }),
}));

const mockLogEvent = jest.fn();
jest.mock('./LogContext', () => ({
  useLogContext: () => ({ logEvent: mockLogEvent }),
}));

jest.mock('../lib/constants', () => ({
  ...jest.requireActual('../lib/constants'),
  isTesting: false,
}));

jest.mock('../graphql/notifications', () => ({
  syncWebPushSubscription: jest.fn().mockResolvedValue({}),
}));

jest.mock('react-onesignal', () => ({
  __esModule: true,
  default: {
    init: jest.fn(),
    login: jest.fn(),
    Notifications: {
      permission: true,
      isPushSupported: jest.fn(() => true),
      requestPermission: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    },
    User: {
      PushSubscription: {
        id: '0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
        optedIn: false,
        optIn: jest.fn(),
        optOut: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
      },
    },
  },
}));

const source = NotificationPromptSource.NotificationsPage;
const subscription = OneSignal.User.PushSubscription;

const renderPushContext = (
  client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  }),
) =>
  renderHook(usePushNotificationContext, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>
        <PushNotificationContextProvider>
          <>{children}</>
        </PushNotificationContextProvider>
      </QueryClientProvider>
    ),
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = { id: 'u1' };
  jest.mocked(isIOSNative).mockReturnValue(false);
  storageWrapper.clear();
  process.env.NEXT_PUBLIC_ONESIGNAL_APP_ID = 'app-id';
  OneSignal.Notifications.permission = true;
  subscription.optedIn = false;
  jest.mocked(OneSignal.init).mockResolvedValue();
  jest.mocked(subscription.optIn).mockImplementation(async () => {
    subscription.optedIn = true;
  });
  jest.mocked(subscription.optOut).mockImplementation(async () => {
    subscription.optedIn = false;
  });
});

afterEach(() => {
  jest.useRealTimers();
});

it('waits for the push SDK to initialize before reporting readiness', async () => {
  let finishInit: () => void = () => undefined;
  jest.mocked(OneSignal.init).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishInit = resolve;
      }),
  );
  const { result } = renderPushContext();

  await waitFor(() => expect(OneSignal.init).toHaveBeenCalled());
  expect(result.current.isInitialized).toBe(false);

  await act(async () => finishInit());

  await waitFor(() => expect(result.current.isInitialized).toBe(true));
  expect(result.current.isPushSupported).toBe(true);
});

it('restores the subscription when remounting with the cached SDK', async () => {
  subscription.optedIn = true;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const { result: initialResult, unmount } = renderPushContext(client);
  await waitFor(() => expect(initialResult.current.isSubscribed).toBe(true));
  unmount();

  const { result } = renderPushContext(client);

  await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  expect(OneSignal.init).toHaveBeenCalledTimes(1);
});

it('subscribes through the Android app instead of the browser', async () => {
  const runtime = globalThis as typeof globalThis & { DailyAndroid?: unknown };
  const postMessage = jest.fn();
  runtime.DailyAndroid = { postMessage, supports: () => true };
  jest.mocked(OneSignal.init).mockClear();

  const { result } = renderPushContext();
  await waitFor(() =>
    expect(postMessage).toHaveBeenCalledWith(
      WebKitMessageHandlers.PushUserId,
      '"u1"',
    ),
  );
  act(() => {
    window.dispatchEvent(new CustomEvent('push-state', { detail: true }));
  });

  await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  expect(OneSignal.init).not.toHaveBeenCalled();
  delete runtime.DailyAndroid;
});

it('waits for the native push state before reporting readiness', async () => {
  jest.mocked(isIOSNative).mockReturnValue(true);
  const { result } = renderPushContext();

  await waitFor(() =>
    expect(postWebKitMessage).toHaveBeenCalledWith(
      WebKitMessageHandlers.PushState,
      null,
    ),
  );
  expect(result.current.isInitialized).toBe(false);

  act(() => {
    window.dispatchEvent(new CustomEvent('push-state', { detail: true }));
  });

  await waitFor(() => expect(result.current.isInitialized).toBe(true));
  expect(result.current.isSubscribed).toBe(true);
});

it('restores native subscription state from the cache after remounting', async () => {
  jest.mocked(isIOSNative).mockReturnValue(true);
  const client = new QueryClient();
  const { result: initialResult, unmount } = renderPushContext(client);

  act(() => {
    window.dispatchEvent(new CustomEvent('push-state', { detail: true }));
  });
  await waitFor(() => expect(initialResult.current.isSubscribed).toBe(true));
  unmount();
  jest.mocked(postWebKitMessage).mockClear();

  const { result } = renderPushContext(client);

  expect(result.current.isInitialized).toBe(true);
  expect(result.current.isSubscribed).toBe(true);
  expect(postWebKitMessage).not.toHaveBeenCalled();
});

it('tells the app again when the same member signs back in', async () => {
  jest.mocked(isIOSNative).mockReturnValue(true);
  // An answer stays fresh for a while in the app, unlike by default.
  const { result, rerender } = renderPushContext(
    new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } }),
  );
  const answer = async () => {
    await waitFor(() =>
      expect(postWebKitMessage).toHaveBeenCalledWith(
        WebKitMessageHandlers.PushUserId,
        'u1',
      ),
    );
    act(() => {
      window.dispatchEvent(new CustomEvent('push-state', { detail: true }));
    });
    await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  };
  await answer();

  mockUser = undefined;
  rerender();
  jest.mocked(postWebKitMessage).mockClear();
  mockUser = { id: 'u1' };
  rerender();
  await answer();
});

it.each([true, false])(
  'preserves native subscription changes (%s) on remount',
  async (subscribed) => {
    jest.mocked(isIOSNative).mockReturnValue(true);
    const client = new QueryClient();
    const { result: initialResult, unmount } = renderPushContext(client);
    act(() => {
      window.dispatchEvent(
        new CustomEvent('push-state', { detail: !subscribed }),
      );
    });
    await waitFor(() => expect(initialResult.current.isInitialized).toBe(true));

    await act(async () => {
      if (subscribed) {
        const pending = initialResult.current.subscribe(source);
        window.dispatchEvent(
          new CustomEvent('push-subscribe', { detail: true }),
        );
        await pending;
      } else {
        await initialResult.current.unsubscribe(source);
      }
    });
    await waitFor(() =>
      expect(initialResult.current.isSubscribed).toBe(subscribed),
    );
    unmount();

    const { result } = renderPushContext(client);
    expect(result.current.isSubscribed).toBe(subscribed);
  },
);

it('settles native initialization when the shell does not reply and ignores late state', async () => {
  jest.useFakeTimers();
  jest.mocked(isIOSNative).mockReturnValue(true);
  const { result } = renderPushContext();
  expect(result.current.isInitialized).toBe(false);

  await act(async () => {
    jest.advanceTimersByTime(5000);
  });
  await waitFor(() => expect(result.current.isInitialized).toBe(true));
  expect(result.current.isSubscribed).toBe(false);

  await act(async () => {
    const pending = result.current.subscribe(source);
    window.dispatchEvent(new CustomEvent('push-subscribe', { detail: true }));
    expect(await pending).toBe(true);
  });
  await waitFor(() => expect(result.current.isSubscribed).toBe(true));

  act(() => {
    window.dispatchEvent(new CustomEvent('push-state', { detail: false }));
  });
  expect(result.current.isSubscribed).toBe(true);
});

it('settles native initialization when the push-state handler is unavailable', async () => {
  jest.mocked(isIOSNative).mockReturnValue(true);
  jest.mocked(postWebKitMessage).mockImplementationOnce(() => {
    throw new Error('Message handler push-state does not exist');
  });
  const { result } = renderPushContext();

  await waitFor(() => expect(result.current.isInitialized).toBe(true));
  expect(result.current.isSubscribed).toBe(false);
});

it('waits for opt-in after browser permission is granted', async () => {
  OneSignal.Notifications.permission = false;
  jest
    .mocked(OneSignal.Notifications.requestPermission)
    .mockImplementationOnce(async () => {
      OneSignal.Notifications.permission = true;
    });
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));

  await act(async () => {
    expect(await result.current.subscribe(source)).toBe(true);
  });

  expect(subscription.optIn).toHaveBeenCalledTimes(1);
  expect(result.current.isSubscribed).toBe(true);
  expect(syncWebPushSubscription).toHaveBeenCalledWith(
    expect.objectContaining({
      subscriptionId: '0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
      optedIn: true,
    }),
  );
});

it('does not report a subscription when permission is granted but opt-in fails', async () => {
  jest.mocked(subscription.optIn).mockResolvedValueOnce();
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));

  await act(async () => {
    expect(await result.current.subscribe(source)).toBe(false);
  });

  expect(result.current.isSubscribed).toBe(false);
  expect(mockLogEvent).not.toHaveBeenCalled();
});

it('does not opt in when browser permission is denied', async () => {
  OneSignal.Notifications.permission = false;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));

  await act(async () => {
    expect(await result.current.subscribe(source)).toBe(false);
  });

  expect(subscription.optIn).not.toHaveBeenCalled();
  expect(syncWebPushSubscription).not.toHaveBeenCalled();
});

it('syncs the same subscription again after notifications are disabled and enabled', async () => {
  subscription.optedIn = true;
  const { result } = renderPushContext();
  await waitFor(() => expect(syncWebPushSubscription).toHaveBeenCalled());

  await act(async () => {
    await result.current.unsubscribe(source);
  });
  expect(result.current.isSubscribed).toBe(false);
  expect(syncWebPushSubscription).toHaveBeenLastCalledWith(
    expect.objectContaining({ optedIn: false }),
  );

  await act(async () => {
    await result.current.subscribe(source);
  });

  expect(syncWebPushSubscription).toHaveBeenLastCalledWith(
    expect.objectContaining({
      subscriptionId: '0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
      optedIn: true,
    }),
  );
});

it('repairs a stale sync marker when explicitly enabling notifications', async () => {
  storageWrapper.setItem(
    'web-push-subscription-synced',
    'u1:0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
  );
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));

  await act(async () => {
    await result.current.subscribe(source);
  });

  expect(syncWebPushSubscription).toHaveBeenCalledWith(
    expect.objectContaining({
      subscriptionId: '0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
      optedIn: true,
    }),
  );
});

it('updates the subscription when browser permission is revoked', async () => {
  subscription.optedIn = true;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  const listener = jest
    .mocked(OneSignal.Notifications.addEventListener)
    .mock.calls.find(([event]) => event === 'permissionChange')?.[1];

  act(() => {
    OneSignal.Notifications.permission = false;
    listener?.(false);
  });

  expect(result.current.isSubscribed).toBe(false);
});

it('opts in and syncs when permission is granted outside the current tab', async () => {
  OneSignal.Notifications.permission = false;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));
  const listener = jest
    .mocked(OneSignal.Notifications.addEventListener)
    .mock.calls.find(([event]) => event === 'permissionChange')?.[1];

  act(() => {
    OneSignal.Notifications.permission = true;
    listener?.(true);
  });

  await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  expect(syncWebPushSubscription).toHaveBeenCalledWith(
    expect.objectContaining({
      subscriptionId: '0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e',
      optedIn: true,
    }),
  );
  expect(mockLogEvent).not.toHaveBeenCalledWith(
    expect.objectContaining({ event_name: LogEvent.ClickEnableNotification }),
  );
});

it('shares pending opt-in with permission events without duplicating click analytics', async () => {
  OneSignal.Notifications.permission = false;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));
  const listener = jest
    .mocked(OneSignal.Notifications.addEventListener)
    .mock.calls.find(([event]) => event === 'permissionChange')?.[1];
  let finishOptIn: () => void = () => undefined;
  jest.mocked(subscription.optIn).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finishOptIn = () => {
          subscription.optedIn = true;
          resolve();
        };
      }),
  );
  jest
    .mocked(OneSignal.Notifications.requestPermission)
    .mockImplementationOnce(async () => {
      OneSignal.Notifications.permission = true;
      listener?.(true);
    });

  let pending: Promise<boolean> = Promise.resolve(false);
  await act(async () => {
    pending = result.current.subscribe(source);
  });
  expect(result.current.isSubscribed).toBe(false);

  await act(async () => {
    finishOptIn();
    expect(await pending).toBe(true);
  });

  expect(subscription.optIn).toHaveBeenCalledTimes(1);
  expect(
    mockLogEvent.mock.calls.filter(
      ([event]) => event.event_name === LogEvent.ClickEnableNotification,
    ),
  ).toHaveLength(1);
});

it('does not send temporary local subscription ids to the API', async () => {
  subscription.optedIn = true;
  renderPushContext();
  await waitFor(() => expect(syncWebPushSubscription).toHaveBeenCalled());
  const listener = jest
    .mocked(subscription.addEventListener)
    .mock.calls.find(([event]) => event === 'change')?.[1];
  jest.mocked(syncWebPushSubscription).mockClear();

  await act(async () => {
    listener?.({
      previous: { id: undefined, token: undefined, optedIn: true },
      current: {
        id: 'local-adbd8e73-8fbb-47ce-a0a3-052e15ad8480',
        token: undefined,
        optedIn: false,
      },
    } as never);
  });

  expect(syncWebPushSubscription).toHaveBeenCalledWith(
    expect.objectContaining({ subscriptionId: undefined, optedIn: false }),
  );
});

it('does not log expected sync failures', async () => {
  subscription.optedIn = true;
  jest.mocked(syncWebPushSubscription).mockRejectedValueOnce({
    response: { errors: [{ extensions: { code: 'UNAUTHENTICATED' } }] },
  });
  renderPushContext();
  await waitFor(() => expect(syncWebPushSubscription).toHaveBeenCalled());

  expect(mockLogEvent).not.toHaveBeenCalled();
});

it('stops retrying opt-in from permission events after a failure', async () => {
  OneSignal.Notifications.permission = false;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isPushSupported).toBe(true));
  const listener = jest
    .mocked(OneSignal.Notifications.addEventListener)
    .mock.calls.find(([event]) => event === 'permissionChange')?.[1];
  jest
    .mocked(subscription.optIn)
    .mockRejectedValue(new Error('Missing app ID'));

  await act(async () => {
    OneSignal.Notifications.permission = true;
    listener?.(true);
  });
  await act(async () => {
    listener?.(true);
  });

  expect(subscription.optIn).toHaveBeenCalledTimes(1);
  expect(mockLogEvent).toHaveBeenCalledTimes(1);
});

it('does not opt in again on permission events when already opted in', async () => {
  subscription.optedIn = true;
  const { result } = renderPushContext();
  await waitFor(() => expect(result.current.isSubscribed).toBe(true));
  const listener = jest
    .mocked(OneSignal.Notifications.addEventListener)
    .mock.calls.find(([event]) => event === 'permissionChange')?.[1];

  await act(async () => {
    listener?.(true);
  });

  expect(subscription.optIn).not.toHaveBeenCalled();
});

it('only treats API-valid UUIDs as syncable subscription ids', () => {
  expect(
    getSyncableSubscriptionId('0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e'),
  ).toBe('0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e');
  expect(
    getSyncableSubscriptionId('local-0b9f7d5e-3c1a-4f2b-9a8e-6d4c2b1a0f9e'),
  ).toBeUndefined();
  expect(
    getSyncableSubscriptionId('0b9f7d5e-3c1a-0f2b-9a8e-6d4c2b1a0f9e'),
  ).toBeUndefined();
  expect(getSyncableSubscriptionId(null)).toBeUndefined();
});
