import { isConnectionError } from './errors';

export const authErrorMessage = {
  connection: "Can't connect. Check your internet and try again.",
  rateLimit: 'Too many attempts. Try again in a minute.',
  wrongCode: 'Wrong code. Try again.',
  expiredCode: 'Code expired. Request a new one.',
  tooManyCodeAttempts: 'Too many tries. Request a new code.',
  verifyCodeFailed: "Couldn't verify the code. Try again.",
  resendCodeFailed: "Couldn't send a new code. Try again.",
};

const getErrorText = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message;
  }

  return typeof error === 'string' ? error : '';
};

// Better Auth sends codes such as INVALID_OTP alongside messages such as
// "Invalid OTP", and callers pass on either, so compare both the same way
const toErrorKey = (text: string): string =>
  text
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_');

/**
 * Friendly copy for failures that aren't about what the user typed: Better
 * Auth's rate limiter (HTTP 429) and requests that never reached the API.
 */
export const getAuthRequestErrorMessage = (
  error: unknown,
): string | undefined => {
  const text = getErrorText(error);

  if (!text) {
    return undefined;
  }

  if (toErrorKey(text).startsWith('TOO_MANY_REQUESTS')) {
    return authErrorMessage.rateLimit;
  }

  if (isConnectionError(text)) {
    return authErrorMessage.connection;
  }

  return undefined;
};

export const getEmailCodeErrorMessage = (error: unknown): string => {
  const key = toErrorKey(getErrorText(error));

  if (key === 'INVALID_OTP') {
    return authErrorMessage.wrongCode;
  }

  if (key === 'OTP_EXPIRED') {
    return authErrorMessage.expiredCode;
  }

  if (key.startsWith('TOO_MANY_ATTEMPTS')) {
    return authErrorMessage.tooManyCodeAttempts;
  }

  return getAuthRequestErrorMessage(error) ?? authErrorMessage.verifyCodeFailed;
};

// Expired or burned codes can't be retried, so the reader needs a new one now
export const shouldRequestNewCode = (message: string): boolean =>
  message === authErrorMessage.expiredCode ||
  message === authErrorMessage.tooManyCodeAttempts;
