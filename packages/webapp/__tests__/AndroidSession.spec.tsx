import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import {
  createAppHandoff,
  exchangeAppHandoff,
} from '@dailydotdev/shared/src/lib/betterAuth';
import { moveWebPushToApp } from '@dailydotdev/shared/src/lib/webPush';
import AndroidHandoffPage from '../pages/android/handoff';
import AndroidSessionPage from '../pages/android/session';
import {
  getAndroidReturnIntent,
  getAndroidReturnUrl,
  getSafeNextPath,
  redeemAndroidSession,
} from '../lib/androidHandoff';

jest.mock('@dailydotdev/shared/src/lib/betterAuth', () => ({
  createAppHandoff: jest.fn(),
  exchangeAppHandoff: jest.fn(),
  getBetterAuthSocialRedirectData: jest.fn(),
}));
jest.mock('@dailydotdev/shared/src/lib/webPush', () => ({
  moveWebPushToApp: jest.fn(),
}));

const runtime = globalThis as typeof globalThis & { DailyAndroid?: unknown };
const postMessage = jest.fn();

const setReferrer = (referrer: string) =>
  Object.defineProperty(document, 'referrer', {
    value: referrer,
    configurable: true,
  });

// The app, holding what it was asked to bring over (or nothing).
const mockApp = (pending: unknown) => {
  postMessage.mockImplementation((name: string) => {
    if (name === 'session-handoff') {
      window.dispatchEvent(new CustomEvent(name, { detail: pending }));
    }
  });
  runtime.DailyAndroid = { supports: () => true, postMessage };
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(createAppHandoff).mockResolvedValue({ code: 'a' });
  jest.mocked(exchangeAppHandoff).mockResolvedValue({ status: true });
  jest.mocked(moveWebPushToApp).mockResolvedValue(true);
  setReferrer('');
});

afterEach(() => {
  delete runtime.DailyAndroid;
});

describe('session page', () => {
  beforeEach(() => {
    window.history.replaceState(
      null,
      '',
      '/android/session#code=code&verifier=verifier&next=%2Fx',
    );
  });

  it('never signs a browser in', async () => {
    render(<AndroidSessionPage />);

    await screen.findByText('Open the daily.dev app to continue');
    expect(exchangeAppHandoff).not.toHaveBeenCalled();
    expect(window.location.hash).toBe('');
  });

  it('ignores a code in the address, which anyone can put there', async () => {
    mockApp(null);

    await expect(redeemAndroidSession()).resolves.toBe('/');
    expect(exchangeAppHandoff).not.toHaveBeenCalled();
  });

  it('redeems what the app is holding and reports back', async () => {
    const pending = { code: 'c', verifier: 'v', next: '/posts/x?y=1' };
    mockApp(pending);

    await expect(redeemAndroidSession()).resolves.toBe('/posts/x?y=1');
    expect(exchangeAppHandoff).toHaveBeenCalledWith(pending);
    expect(postMessage).toHaveBeenLastCalledWith(
      'session-handoff-done',
      'true',
    );
  });

  it('tells the app when it failed, so it is offered again', async () => {
    mockApp({ code: 'c', verifier: 'v' });
    jest.mocked(exchangeAppHandoff).mockResolvedValue({ error: 'no' });

    await redeemAndroidSession();
    expect(postMessage).toHaveBeenLastCalledWith(
      'session-handoff-done',
      'false',
    );
  });
});

describe('handoff page', () => {
  const getLink = () => screen.findByRole('link', { name: /Continue/ });

  beforeEach(() => {
    window.history.replaceState(null, '', '/android/handoff?challenge=x');
  });

  it('moves push only when the app opened the page', async () => {
    setReferrer('android-app://dev.daily/');
    render(<AndroidHandoffPage />);

    expect(await getLink()).toHaveAttribute(
      'href',
      expect.stringContaining('#code=a&push=1#Intent;'),
    );
  });

  it('leaves push alone when a link opened it', async () => {
    setReferrer('https://evil.com/');
    render(<AndroidHandoffPage />);

    await getLink();
    expect(moveWebPushToApp).not.toHaveBeenCalled();
  });

  it('keeps push for the next try when no code could be made', async () => {
    setReferrer('android-app://dev.daily/');
    jest.mocked(createAppHandoff).mockResolvedValue({ error: 'failed' });
    render(<AndroidHandoffPage />);

    expect(await getLink()).toHaveAttribute(
      'href',
      expect.stringContaining('#error=failed#Intent;'),
    );
    await waitFor(() => expect(moveWebPushToApp).not.toHaveBeenCalled());
  });
});

it('continues only to a path of ours', () => {
  expect(getSafeNextPath('/posts/x?y=1')).toBe('/posts/x?y=1');
  [null, 'https://evil.com/x', '//evil.com/x', 'data:text/html,x'].forEach(
    (next) => expect(getSafeNextPath(next)).toBe('/'),
  );
  expect(getSafeNextPath('/.//evil.com/x')).toBe('/evil.com/x');
});

it('returns the result in the fragment', () => {
  const url = new URL(getAndroidReturnUrl({ code: 'a', push: true }));

  expect(url.pathname).toBe('/android/session');
  expect(url.search).toBe('');
  expect(url.hash).toBe('#code=a&push=1');
});

it('names our package where the member has to tap', () => {
  expect(getAndroidReturnIntent({ code: 'a' })).toBe(
    `intent://${window.location.host}/android/session#code=a#Intent;scheme=http;package=dev.daily;end`,
  );
});
