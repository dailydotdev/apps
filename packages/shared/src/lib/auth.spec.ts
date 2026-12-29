import {
  isNativeAuthSupported,
  NATIVE_AUTH_TIMEOUT_MS,
  requestNativeAuth,
} from './auth';
import { WebKitMessageHandlers } from './ios';

type WebkitWindow = typeof globalThis & {
  webkit?: { messageHandlers?: Record<string, { postMessage: jest.Mock }> };
};

const dispatchNativeAuth = (detail: unknown) =>
  globalThis.dispatchEvent(new CustomEvent('native-auth', { detail }));

describe('requestNativeAuth', () => {
  const runtime = globalThis as WebkitWindow;
  const postMessage = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    runtime.webkit = {
      messageHandlers: { [WebKitMessageHandlers.NativeAuth]: { postMessage } },
    };
    document.documentElement.classList.add('ios');
  });

  afterEach(() => {
    jest.useRealTimers();
    postMessage.mockReset();
    delete runtime.webkit;
    document.documentElement.classList.remove('ios');
  });

  it('asks the iOS app for the provider and resolves with its token', async () => {
    const promise = requestNativeAuth('google');
    expect(postMessage).toHaveBeenCalledWith('google');

    const reply = { provider: 'google', token: 'id-token', nonce: 'nonce' };
    dispatchNativeAuth(reply);

    await expect(promise).resolves.toEqual(reply);
  });

  it('resolves undefined when the app reports a cancel or failure', async () => {
    const onTimeout = jest.fn();
    const promise = requestNativeAuth('google', { onTimeout });

    dispatchNativeAuth(null);

    await expect(promise).resolves.toBeUndefined();
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it('hands the failure reason over when the app reports one', async () => {
    const onFailure = jest.fn();
    const onTimeout = jest.fn();
    const promise = requestNativeAuth('google', { onFailure, onTimeout });

    const failure = {
      provider: 'google',
      error: 'The operation couldn’t be completed.',
      cancelled: false,
      code: 'com.google.GIDSignIn:-4',
    };
    dispatchNativeAuth(failure);

    await expect(promise).resolves.toBeUndefined();
    expect(onFailure).toHaveBeenCalledWith(failure);
    expect(onTimeout).not.toHaveBeenCalled();
  });

  it('stops waiting when the app never replies', async () => {
    const onTimeout = jest.fn();
    const promise = requestNativeAuth('google', { onTimeout });

    jest.advanceTimersByTime(NATIVE_AUTH_TIMEOUT_MS);

    await expect(promise).resolves.toBeUndefined();
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it('drops a reply that arrives after the timeout', async () => {
    const promise = requestNativeAuth('google', { timeoutMs: 1000 });
    jest.advanceTimersByTime(1000);
    await expect(promise).resolves.toBeUndefined();

    const listener = jest.fn();
    globalThis.addEventListener('native-auth', listener);
    dispatchNativeAuth({ provider: 'google', token: 'late', nonce: 'n' });
    globalThis.removeEventListener('native-auth', listener);

    // Only the spy heard it: no request was left waiting on the event.
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('does not let a late reply for another provider complete the next request', async () => {
    const first = requestNativeAuth('google', { timeoutMs: 1000 });
    jest.advanceTimersByTime(1000);
    await expect(first).resolves.toBeUndefined();

    const onFailure = jest.fn();
    const next = requestNativeAuth('apple', { onFailure });
    dispatchNativeAuth({
      provider: 'google',
      token: 'google-token',
      nonce: 'n',
    });

    await expect(next).resolves.toBeUndefined();
    expect(onFailure).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'google' }),
    );
  });

  it('accepts a reply for the same provider after a timed-out request', async () => {
    const first = requestNativeAuth('google', { timeoutMs: 1000 });
    jest.advanceTimersByTime(1000);
    await expect(first).resolves.toBeUndefined();

    const next = requestNativeAuth('google');
    const reply = { provider: 'google', token: 'google-token', nonce: 'n' };
    dispatchNativeAuth(reply);

    await expect(next).resolves.toEqual(reply);
  });
});

describe('requestNativeAuth on Android', () => {
  const runtime = globalThis as typeof globalThis & { DailyAndroid?: unknown };
  const postMessage = jest.fn();

  beforeEach(() => {
    postMessage.mockReset();
    runtime.DailyAndroid = {
      postMessage,
      supports: (name: string) => name === WebKitMessageHandlers.NativeAuth,
    };
  });

  afterEach(() => {
    delete runtime.DailyAndroid;
  });

  it('signs in with GitHub and Google through the app, never with Apple', () => {
    expect(isNativeAuthSupported('github')).toBe(true);
    expect(isNativeAuthSupported('google')).toBe(true);
    expect(isNativeAuthSupported('apple')).toBe(false);
  });

  it('leaves the app without a bridge to the web flow', () => {
    delete runtime.DailyAndroid;

    expect(isNativeAuthSupported('github')).toBe(false);
    expect(isNativeAuthSupported('google')).toBe(false);
  });

  it('resolves with the code of a sign-in in the browser', async () => {
    const promise = requestNativeAuth('github');
    expect(postMessage).toHaveBeenCalledWith(
      WebKitMessageHandlers.NativeAuth,
      JSON.stringify({ provider: 'github', browser: true }),
    );

    const reply = {
      provider: 'github',
      handoff: { code: 'code', verifier: 'verifier' },
    };
    dispatchNativeAuth(reply);

    await expect(promise).resolves.toEqual(reply);
  });
});
