import React from 'react';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { TestBootProvider } from '../../__tests__/helpers/boot';
import {
  betterAuthSendVerificationOTP,
  betterAuthSignIn,
} from '../lib/betterAuth';
import { labels } from '../lib/labels';
import useLogin from './useLogin';

jest.mock('../lib/betterAuth', () =>
  Object.defineProperties(
    {},
    {
      ...Object.getOwnPropertyDescriptors(
        jest.requireActual('../lib/betterAuth'),
      ),
      betterAuthSignIn: { value: jest.fn(), enumerable: true },
      betterAuthSendVerificationOTP: { value: jest.fn(), enumerable: true },
    },
  ),
);

const signIn = betterAuthSignIn as jest.Mock;
const sendOTP = betterAuthSendVerificationOTP as jest.Mock;

const renderLogin = (onSuccessfulLogin = jest.fn()) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestBootProvider client={new QueryClient()}>{children}</TestBootProvider>
  );
  const { result } = renderHook(() => useLogin({ onSuccessfulLogin }), {
    wrapper,
  });

  act(() => {
    result.current.onPasswordLogin({
      identifier: 'dev@daily.dev',
      password: 'correct horse',
    });
  });

  return { result, onSuccessfulLogin };
};

beforeEach(() => {
  jest.clearAllMocks();
});

it('sends a new code and opens verification for an unverified email', async () => {
  signIn.mockResolvedValue({
    code: 'EMAIL_NOT_VERIFIED',
    error: 'Email not verified',
  });
  sendOTP.mockResolvedValue({ success: true });

  const { result, onSuccessfulLogin } = renderLogin();

  await waitFor(() => expect(onSuccessfulLogin).toHaveBeenCalledWith(true));
  expect(sendOTP).toHaveBeenCalledWith('dev@daily.dev');
  expect(result.current.loginHint?.[0]).toBeNull();
});

it('tells a rate limited user to wait instead of blaming the password', async () => {
  signIn.mockResolvedValue({
    error: 'Too many requests. Please try again later.',
  });

  const { result } = renderLogin();

  await waitFor(() =>
    expect(result.current.loginHint?.[0]).toBe(
      labels.auth.error.tooManyAttempts,
    ),
  );
});
