import type {
  NativeAuthHandoff,
  NativeAuthResponse,
  NativeAuthToken,
} from './auth';
import { apiUrl } from './config';
import { gqlClient } from '../graphql/common';
import { SET_PASSWORD_MUTATION } from '../graphql/users';

export type BetterAuthResponse = {
  error?: string;
  code?: string;
  message?: string;
  status?: boolean;
  user?: {
    id: string;
    name: string;
    email: string;
  };
};

type BetterAuthResult<T = Record<string, unknown>> = T &
  Pick<BetterAuthResponse, 'error' | 'code' | 'message' | 'status'>;

export type BetterAuthSocialRedirectResponse = BetterAuthResult<{
  url?: string;
  redirect?: boolean;
}>;

export const getBetterAuthErrorMessage = (
  error: unknown,
  fallbackError = 'Request failed',
): string => {
  if (typeof error === 'string' && error) {
    return error;
  }

  if (error && typeof error === 'object') {
    if ('message' in error && typeof error.message === 'string') {
      return error.message;
    }

    if ('error' in error && typeof error.error === 'string') {
      return error.error;
    }

    if ('code' in error && typeof error.code === 'string') {
      return error.code;
    }

    try {
      return JSON.stringify(error);
    } catch {
      return fallbackError;
    }
  }

  return fallbackError;
};

const betterAuthPost = async <T = Record<string, unknown>>(
  path: string,
  body?: Record<string, unknown>,
  fallbackError = 'Request failed',
  headers?: Record<string, string>,
): Promise<BetterAuthResult<T>> => {
  try {
    const res = await fetch(`${apiUrl}/auth/${path}`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', ...headers },
      ...(body && { body: JSON.stringify(body) }),
    });

    if (!res.ok) {
      try {
        const data = (await res.json()) as BetterAuthResult<T>;
        return {
          ...data,
          error: data?.message || data?.error || data?.code || fallbackError,
        } as BetterAuthResult<T>;
      } catch {
        return { error: fallbackError } as BetterAuthResult<T>;
      }
    }

    return res.json();
  } catch (error) {
    return {
      error: getBetterAuthErrorMessage(error, fallbackError),
    } as BetterAuthResult<T>;
  }
};

export const betterAuthSignIn = async ({
  email,
  password,
  turnstileToken,
}: {
  email: string;
  password: string;
  turnstileToken?: string;
}): Promise<BetterAuthResponse> => {
  const headers: Record<string, string> = {};
  if (turnstileToken) {
    headers['x-captcha-response'] = turnstileToken;
  }
  return betterAuthPost(
    'sign-in/email',
    { email, password },
    'Sign in failed',
    Object.keys(headers).length > 0 ? headers : undefined,
  );
};

// Tells daily-api who is signing up, so a founder's account starts with
// gamification off
export enum SignupIntent {
  Company = 'company',
}

export const betterAuthSignUp = async ({
  name,
  email,
  password,
  turnstileToken,
  username,
  experienceLevel,
  company,
  title,
  cloudProvider,
  referral,
  referralOrigin,
  timezone,
  region,
  acceptedMarketing,
  signupIntent,
}: {
  name: string;
  email: string;
  password: string;
  turnstileToken?: string;
  username?: string;
  experienceLevel?: string;
  company?: string;
  title?: string;
  cloudProvider?: string;
  referral?: string;
  referralOrigin?: string;
  timezone?: string;
  region?: string;
  acceptedMarketing?: boolean;
  signupIntent?: SignupIntent;
}): Promise<BetterAuthResponse> => {
  const headers: Record<string, string> = {};
  if (turnstileToken) {
    headers['x-captcha-response'] = turnstileToken;
  }
  return betterAuthPost(
    'sign-up/email',
    {
      name,
      email,
      password,
      username,
      experienceLevel,
      company,
      title,
      cloudProvider,
      referral,
      referralOrigin,
      timezone,
      region,
      acceptedMarketing,
      signupIntent,
    },
    'Sign up failed',
    Object.keys(headers).length > 0 ? headers : undefined,
  );
};

export type BetterAuthSignUpErrorField =
  | 'password'
  | 'traits.email'
  | 'traits.username'
  | 'traits.experienceLevel';

const PASSWORD_ERROR_CODES = [
  'PASSWORD_TOO_SHORT',
  'PASSWORD_TOO_LONG',
  'INVALID_PASSWORD',
];

/**
 * Better Auth answers a failed sign up with a single error, so work out which
 * field it belongs to. Anything unrecognised stays on the email field, which
 * is where general sign up errors have always been shown.
 */
export const getBetterAuthSignUpErrorField = (
  response: Pick<BetterAuthResponse, 'code' | 'message' | 'error'>,
): BetterAuthSignUpErrorField => {
  const code = response.code?.toUpperCase() ?? '';
  const message = (response.message || response.error || '').toLowerCase();

  if (
    PASSWORD_ERROR_CODES.includes(code) ||
    /^(password|invalid password)\b/.test(message)
  ) {
    return 'password';
  }

  if (message.startsWith('username')) {
    return 'traits.username';
  }

  if (message.startsWith('experiencelevel')) {
    return 'traits.experienceLevel';
  }

  return 'traits.email';
};

type SocialAdditionalData = Record<string, unknown>;

const getBetterAuthSocialRedirect = async (
  path: string,
  provider: string,
  callbackURL: string,
  additionalData?: SocialAdditionalData,
  scopes?: string[],
): Promise<BetterAuthSocialRedirectResponse> => {
  const absoluteCallbackURL = callbackURL.startsWith('http')
    ? callbackURL
    : `${window.location.origin}${
        callbackURL.startsWith('/') ? '' : '/'
      }${callbackURL}`;

  const response = await betterAuthPost<{
    url?: string;
    redirect?: boolean;
  }>(
    path,
    {
      provider,
      callbackURL: absoluteCallbackURL,
      errorCallbackURL: absoluteCallbackURL,
      disableRedirect: true,
      ...(additionalData && { additionalData }),
      ...(scopes?.length && { scopes }),
    },
    'Failed to get social auth URL',
  );

  return {
    url: response.url,
    redirect: response.redirect,
    ...response,
  };
};

export const getBetterAuthSocialRedirectData = (
  provider: string,
  callbackURL: string,
  additionalData?: SocialAdditionalData,
  scopes?: string[],
): Promise<BetterAuthSocialRedirectResponse> =>
  getBetterAuthSocialRedirect(
    'sign-in/social',
    provider,
    callbackURL,
    additionalData,
    scopes,
  );

export const getBetterAuthSocialUrl = (
  provider: string,
  callbackURL: string,
): Promise<string | undefined> =>
  getBetterAuthSocialRedirectData(provider, callbackURL).then(({ url }) => url);

export const betterAuthSignInWithIdToken = async ({
  provider,
  token,
  nonce,
  additionalData,
}: {
  provider: string;
  token: string;
  nonce?: string;
  additionalData?: SocialAdditionalData;
}): Promise<BetterAuthResponse> => {
  return betterAuthPost(
    'sign-in/social',
    {
      provider,
      idToken: {
        token,
        ...(nonce && { nonce }),
      },
      ...(additionalData && { additionalData }),
    },
    'Native sign in failed',
  );
};

export type AppHandoff = { code: string } | { error: 'signed-out' | 'failed' };

export const createAppHandoff = async (
  codeChallenge: string,
): Promise<AppHandoff> => {
  const { code, error } = await betterAuthPost<{ code?: string }>(
    'app-handoff/create',
    { codeChallenge },
    'Failed to create a sign-in code',
  );

  // On an error `code` is the error's own.
  if (error || !code) {
    return { error: code === 'UNAUTHORIZED' ? 'signed-out' : 'failed' };
  }
  return { code };
};

export const exchangeAppHandoff = async ({
  code,
  verifier,
}: NativeAuthHandoff['handoff']): Promise<BetterAuthResponse> =>
  betterAuthPost(
    'app-handoff/exchange',
    { code, codeVerifier: verifier },
    'Native sign in failed',
  );

/** Finishes what `requestNativeAuth` started, whichever way the app took. */
export const betterAuthSignInNatively = (
  provider: string,
  res: NativeAuthResponse,
  additionalData?: SocialAdditionalData,
): Promise<BetterAuthResponse> =>
  'handoff' in res
    ? exchangeAppHandoff(res.handoff)
    : betterAuthSignInWithIdToken({
        provider: provider.toLowerCase(),
        token: res.token,
        nonce: res.nonce,
        additionalData,
      });

export const betterAuthOneTapCallback = async ({
  idToken,
  timezone,
  signupIntent,
}: {
  idToken: string;
  timezone?: string;
  signupIntent?: SignupIntent;
}): Promise<BetterAuthResponse> => {
  const headers: Record<string, string> = {
    ...(timezone && { 'x-timezone': timezone }),
    ...(signupIntent && { 'x-signup-intent': signupIntent }),
  };
  return betterAuthPost(
    'one-tap/callback',
    { idToken },
    'One Tap sign in failed',
    Object.keys(headers).length > 0 ? headers : undefined,
  );
};

export const getBetterAuthLinkSocialUrl = (
  provider: string,
  callbackURL: string,
): Promise<string | undefined> =>
  getBetterAuthSocialRedirect('link-social', provider, callbackURL).then(
    ({ url }) => url,
  );

export const betterAuthLinkIdToken = async ({
  provider,
  token,
  nonce,
}: NativeAuthToken): Promise<BetterAuthResponse> =>
  betterAuthPost(
    'link-social',
    { provider, idToken: { token, nonce } },
    'Failed to connect the account',
  );

export const getBetterAuthProviders = async (): Promise<{
  ok: boolean;
  result: string[];
  accounts: { id: string; providerId: string }[];
}> => {
  const res = await fetch(`${apiUrl}/auth/list-accounts`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    return { ok: false, result: [], accounts: [] };
  }
  const accounts: { id: string; providerId: string }[] = await res.json();
  const providers = accounts.map((a) =>
    a.providerId === 'credential' ? 'password' : a.providerId,
  );
  return { ok: true, result: providers, accounts };
};

export const unlinkBetterAuthAccount = async (
  providerId: string,
  accounts: { id: string; providerId: string }[] = [],
): Promise<{ status: boolean }> => {
  const account = accounts.find((a) => a.providerId === providerId);
  if (!account) {
    return { status: false };
  }

  const res = await fetch(`${apiUrl}/auth/unlink-account`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId: account.id }),
  });
  if (!res.ok) {
    return { status: false };
  }
  return res.json();
};

export const betterAuthSetPassword = async (
  newPassword: string,
): Promise<{ status?: boolean; error?: string; code?: string }> => {
  try {
    await gqlClient.request(SET_PASSWORD_MUTATION, { newPassword });
    return { status: true };
  } catch (error) {
    return {
      error: getBetterAuthErrorMessage(error, 'Failed to set password'),
    };
  }
};

export const betterAuthChangeEmail = async (
  newEmail: string,
): Promise<{ success?: boolean; error?: string }> => {
  return betterAuthPost(
    'email-otp/request-email-change',
    { newEmail },
    'Failed to change email',
  );
};

export const betterAuthVerifyChangeEmail = async (
  newEmail: string,
  code: string,
): Promise<{ success?: boolean; error?: string }> => {
  return betterAuthPost(
    'email-otp/change-email',
    { newEmail, otp: code },
    'Failed to verify email change',
  );
};

export const betterAuthSendSignupVerification = async (): Promise<{
  status?: boolean;
  error?: string;
}> => {
  return betterAuthPost(
    'send-signup-verification',
    undefined,
    'Failed to send verification code',
  );
};

export const betterAuthVerifySignupEmail = async (
  code: string,
): Promise<{ status?: boolean; error?: string }> => {
  return betterAuthPost(
    'verify-signup-email',
    { code },
    'Failed to verify email',
  );
};

export const betterAuthSendVerificationOTP = async (
  email: string,
): Promise<{ success?: boolean; error?: string }> => {
  return betterAuthPost(
    'email-otp/send-verification-otp',
    { email, type: 'email-verification' },
    'Failed to send verification code',
  );
};

export const betterAuthVerifyEmailOTP = async (
  email: string,
  otp: string,
): Promise<{ status?: boolean; error?: string }> => {
  return betterAuthPost(
    'email-otp/verify-email',
    { email, otp },
    'Failed to verify email',
  );
};

export const betterAuthChangePassword = async (
  currentPassword: string,
  newPassword: string,
): Promise<{ error?: string; code?: string }> => {
  return betterAuthPost(
    'change-password',
    { currentPassword, newPassword },
    'Failed to change password',
  );
};

export const betterAuthForgetPassword = async (
  email: string,
  redirectTo: string,
): Promise<{ status?: boolean; error?: string }> => {
  return betterAuthPost(
    'request-password-reset',
    { email, redirectTo },
    'Failed to send password reset email',
  );
};

export const betterAuthResetPassword = async (
  newPassword: string,
  token: string,
): Promise<{ status?: boolean; error?: string; code?: string }> => {
  return betterAuthPost(
    'reset-password',
    { newPassword, token },
    'Failed to reset password',
  );
};
