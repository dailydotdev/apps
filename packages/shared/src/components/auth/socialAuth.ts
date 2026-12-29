import type { Boot } from '../../lib/boot';
import { labels } from '../../lib/labels';

export const SOCIAL_AUTH_RETRY_MESSAGE =
  "We couldn't complete your social sign-in. Please try again.";

export const IN_APP_BROWSER_AUTH_MESSAGE =
  "Sign-in doesn't work inside this app. Tap the menu and choose Open in browser to continue.";

export const GITHUB_EMAIL_NOT_VERIFIED_ERROR = 'github_email_not_verified';

const SOCIAL_AUTH_RESTART_MESSAGE = 'Your sign-in expired. Try again.';

// Better Auth reports OAuth callback failures as snake_case codes. A retry
// fixes most of them, but not the ones where the account itself is the
// problem, so those say what to do instead.
const socialAuthErrorMessages: Record<string, string> = {
  [GITHUB_EMAIL_NOT_VERIFIED_ERROR]: labels.auth.error.githubEmailNotVerified,
  access_denied: 'Sign-in canceled.',
  account_not_linked: labels.auth.error.existingEmail,
  unable_to_link_account: labels.auth.error.existingEmail,
  email_not_found:
    "We didn't get an email from that account. Sign up with email instead.",
  email_not_verified: 'Verify your email with that provider, then try again.',
  state_mismatch: SOCIAL_AUTH_RESTART_MESSAGE,
  state_not_found: SOCIAL_AUTH_RESTART_MESSAGE,
  please_restart_the_process: SOCIAL_AUTH_RESTART_MESSAGE,
  invalid_code: SOCIAL_AUTH_RESTART_MESSAGE,
  no_code: SOCIAL_AUTH_RESTART_MESSAGE,
};

export const getSocialAuthErrorMessage = (
  error?: string,
  fallback = SOCIAL_AUTH_RETRY_MESSAGE,
): string => (error && socialAuthErrorMessages[error]) || fallback;

export const SOCIAL_AUTH_POPUP_CLOSED_ERROR =
  'Social auth popup closed without completing';

const SOCIAL_AUTH_BOOT_RETRY_DELAYS_MS = [0, 250, 750] as const;

// Background re-check after the popup reports closed with no session yet:
// wait 2s, then 3s more (~5s total) before giving up silently.
export const SOCIAL_AUTH_POPUP_CLOSED_RECHECK_DELAYS_MS = [2000, 3000] as const;

export const SOCIAL_AUTH_CALLBACK_BOOT_RETRY_DELAYS_MS = [
  0, 250, 750, 1500, 2500, 4000,
] as const;

type BootUser = Partial<Boot>['user'];
export type SocialAuthBootUser = NonNullable<BootUser>;
type RefetchBoot = (options?: {
  cancelRefetch?: boolean;
}) => Promise<{ data?: Partial<Boot> }>;

const delay = (delayMs: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, delayMs);
  });

export const hasSocialAuthBootUser = (
  user?: BootUser,
): user is NonNullable<BootUser> =>
  !!user &&
  typeof user === 'object' &&
  ('email' in user || 'providers' in user);

const refetchSocialAuthBootAttempt = async (
  refetchBoot: RefetchBoot,
  retryDelaysMs: readonly number[],
  attempt = 0,
  lastBoot?: Partial<Boot>,
): Promise<Partial<Boot> | undefined> => {
  const delayMs = retryDelaysMs[attempt];

  if (typeof delayMs === 'undefined') {
    return lastBoot;
  }

  if (delayMs > 0) {
    await delay(delayMs);
  }

  const { data: boot } = await refetchBoot({ cancelRefetch: false });

  if (hasSocialAuthBootUser(boot?.user)) {
    return boot;
  }

  return refetchSocialAuthBootAttempt(
    refetchBoot,
    retryDelaysMs,
    attempt + 1,
    boot,
  );
};

export const getSocialAuthCallbackError = (
  data?: unknown,
): string | undefined => {
  if (!data || typeof data !== 'object') {
    return undefined;
  }

  const callbackData = data as Record<string, unknown>;
  const { error, error_description: errorDescription, message } = callbackData;
  if (typeof error === 'string' && error.trim().length > 0) {
    return error;
  }

  if (
    typeof errorDescription === 'string' &&
    errorDescription.trim().length > 0
  ) {
    return errorDescription;
  }

  if (typeof message === 'string' && message.trim().length > 0) {
    return message;
  }

  return undefined;
};

export const refetchSocialAuthBoot = async (
  refetchBoot: RefetchBoot,
  retryDelaysMs: readonly number[] = SOCIAL_AUTH_BOOT_RETRY_DELAYS_MS,
): Promise<Partial<Boot> | undefined> =>
  refetchSocialAuthBootAttempt(refetchBoot, retryDelaysMs);
