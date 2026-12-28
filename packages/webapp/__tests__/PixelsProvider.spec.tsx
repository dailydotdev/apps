import type { ReactNode } from 'react';
import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/router';
import { TestBootProvider } from '@dailydotdev/shared/__tests__/helpers/boot';
import defaultUser from '@dailydotdev/shared/__tests__/fixture/loggedUser';
import { usePixelsContext } from '@dailydotdev/shared/src/contexts/PixelsContext';
import {
  IOS_TRACKING_COOKIE,
  IOS_TRACKING_STATUS_EVENT,
  WebKitMessageHandlers,
} from '@dailydotdev/shared/src/lib/ios';
import { AD_ATTRIBUTION_COOKIE } from '@dailydotdev/shared/src/lib/coreAdEvents';
import { PixelsProvider } from '../context/PixelsContext';

jest.mock('@dailydotdev/shared/src/lib/constants', () => ({
  ...jest.requireActual('@dailydotdev/shared/src/lib/constants'),
  isProduction: true,
}));

jest.mock('next/script', () => ({
  __esModule: true,
  default: ({ id, src }: { id?: string; src?: string }) => (
    <i data-testid="pixel">{id ?? src}</i>
  ),
}));

const ALL_PIXELS = [
  'fb-pixel',
  'https://www.googletagmanager.com/gtag/js?id=G-VTGLXD7QSN',
  'ga-script',
  'tiktok-pixel',
  'twitter-pixel',
  'reddit-pixel',
  'quora-pixel',
];

const runtime = globalThis as typeof globalThis & {
  webkit?: { messageHandlers: Record<string, { postMessage: jest.Mock }> };
};

const setUserAgent = (suffix = '') =>
  jest
    .spyOn(navigator, 'userAgent', 'get')
    .mockReturnValue(`Mozilla/5.0 Safari/604.1${suffix}`);

const openIOSApp = () => {
  const postMessage = jest.fn();
  setUserAgent(' PWAShell');
  runtime.webkit = {
    messageHandlers: { [WebKitMessageHandlers.TrackEvent]: { postMessage } },
  };
  document.documentElement.classList.add('ios');
  return postMessage;
};

const answerTracking = (status: string) => {
  document.cookie = `${IOS_TRACKING_COOKIE}=${status}; path=/`;
  globalThis.dispatchEvent(
    new CustomEvent(IOS_TRACKING_STATUS_EVENT, { detail: status }),
  );
};

const SignupButton = () => {
  const { trackSignup } = usePixelsContext();
  return (
    <button type="button" onClick={() => trackSignup(defaultUser)}>
      Sign up
    </button>
  );
};

const renderProvider = (children: ReactNode = null) =>
  render(
    <TestBootProvider
      client={new QueryClient()}
      auth={{ user: defaultUser, isAuthReady: true, isGdprCovered: false }}
    >
      <PixelsProvider>
        <div>{children}</div>
      </PixelsProvider>
    </TestBootProvider>,
  );

const loadedPixels = () =>
  screen.queryAllByTestId('pixel').map((pixel) => pixel.textContent);

const expireCookie = (name: string) => {
  document.cookie = `${name}=; max-age=0; path=/`;
};

beforeEach(() => {
  jest.mocked(useRouter).mockReturnValue({
    query: { fbclid: 'IwAR1' },
    pathname: '/',
    isReady: true,
  } as unknown as ReturnType<typeof useRouter>);
});

afterEach(() => {
  jest.restoreAllMocks();
  delete runtime.webkit;
  document.documentElement.classList.remove('ios');
  expireCookie(IOS_TRACKING_COOKIE);
  expireCookie(AD_ATTRIBUTION_COOKIE);
});

it('should load every pixel and keep the ad click ids on the web', () => {
  setUserAgent();
  renderProvider();

  expect(loadedPixels()).toEqual(ALL_PIXELS);
  expect(document.cookie).toContain(AD_ATTRIBUTION_COOKIE);
});

it('should load no pixel in an iOS app that does not report the permission', () => {
  openIOSApp();
  renderProvider();

  expect(loadedPixels()).toEqual([]);
});

it('should not track before the iOS app marks the page as its own', () => {
  // The app adds the `ios` class when the document ends, after the first render
  setUserAgent(' PWAShell');
  renderProvider();

  expect(loadedPixels()).toEqual([]);
  expect(document.cookie).not.toContain(AD_ATTRIBUTION_COOKIE);
});

it('should follow the answer to the tracking prompt', () => {
  openIOSApp();
  renderProvider();

  act(() => answerTracking('denied'));
  expect(loadedPixels()).toEqual([]);

  act(() => answerTracking('authorized'));
  expect(loadedPixels()).toEqual(ALL_PIXELS);
});

it('should give the user details only to an iOS app that keeps to the permission', () => {
  const postMessage = openIOSApp();
  renderProvider(<SignupButton />);

  screen.getByText('Sign up').click();
  expect(postMessage).toHaveBeenLastCalledWith({ eventName: 'signup' });

  act(() => answerTracking('not-determined'));
  screen.getByText('Sign up').click();
  expect(postMessage).toHaveBeenLastCalledWith({
    eventName: 'signup',
    email: defaultUser.email,
    userId: defaultUser.id,
  });
});
