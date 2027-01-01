import React from 'react';
import { act, render, waitFor } from '@testing-library/react';
import type { AuthContextData } from './AuthContext';
import AuthContext from './AuthContext';
import ProgressiveEnhancementContext from './ProgressiveEnhancementContext';
import { SubscriptionContextProvider } from './SubscriptionContext';
import { createSubscriptionClient } from '../graphql/subscriptions';

jest.mock('../graphql/subscriptions', () => ({
  createSubscriptionClient: jest.fn(),
}));
jest.mock('../lib/idleCallback', () => ({
  requestIdleCallback: (callback: () => void) => callback(),
}));

const mockRefreshUnreadCount = jest.fn();
jest.mock('../hooks/useRefreshUnreadCount', () => ({
  useRefreshUnreadCount: () => mockRefreshUnreadCount,
}));

const inMinutes = (minutes: number) =>
  new Date(Date.now() + minutes * 60_000).toISOString();

const terminate = jest.fn();
const refetchBoot = jest.fn();
let onConnected: () => void;

const renderProvider = async (auth: Partial<AuthContextData> = {}) => {
  render(
    <ProgressiveEnhancementContext.Provider
      value={{
        windowLoaded: true,
        asyncImageSupport: false,
        nativeShareSupport: false,
      }}
    >
      <AuthContext.Provider
        value={
          {
            tokenRefreshed: true,
            accessToken: { token: 'first', expiresIn: inMinutes(15) },
            refetchBoot,
            ...auth,
          } as AuthContextData
        }
      >
        <SubscriptionContextProvider />
      </AuthContext.Provider>
    </ProgressiveEnhancementContext.Provider>,
  );
  await waitFor(() => expect(createSubscriptionClient).toHaveBeenCalled());
  await act(async () => undefined);
  return jest.mocked(createSubscriptionClient).mock.calls[0][0];
};

const hidePage = () => {
  jest.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  document.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(createSubscriptionClient).mockReturnValue({
    on: (_: string, callback: () => void) => {
      onConnected = callback;
      return jest.fn();
    },
    terminate,
  } as unknown as ReturnType<typeof createSubscriptionClient>);
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('should refresh the unread count on a reconnect only', async () => {
  await renderProvider();
  act(() => onConnected());
  expect(mockRefreshUnreadCount).not.toHaveBeenCalled();
  act(() => onConnected());
  expect(mockRefreshUnreadCount).toHaveBeenCalledTimes(1);
});

it('should reconnect with a new token once the old one expired', async () => {
  refetchBoot.mockResolvedValue({
    data: { accessToken: { token: 'second', expiresIn: inMinutes(15) } },
  });
  const { getToken, refreshToken } = await renderProvider({
    accessToken: { token: 'first', expiresIn: inMinutes(-1) },
  });
  expect(getToken()).toBe('first');
  await refreshToken();
  expect(getToken()).toBe('second');
  await refreshToken();
  expect(refetchBoot).toHaveBeenCalledTimes(1);
});

it('should keep a token that is still valid', async () => {
  const { getToken, refreshToken } = await renderProvider();
  await refreshToken();
  expect(refetchBoot).not.toHaveBeenCalled();
  expect(getToken()).toBe('first');
});

it('should disconnect an app that leaves the screen', async () => {
  await renderProvider({ isAndroidApp: true });
  hidePage();
  expect(terminate).toHaveBeenCalledTimes(1);
});

it('should keep a hidden browser tab connected', async () => {
  await renderProvider();
  hidePage();
  expect(terminate).not.toHaveBeenCalled();
});
