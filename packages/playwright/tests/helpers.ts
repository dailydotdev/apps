import { createHmac, randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';

export const TRACKING_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365 * 10;

export const extractRootDomain = (hostname: string): string => {
  const host = hostname.split(':')[0];
  if (host === '127.0.0.1') {
    return host;
  }
  const parts = host.split('.');
  while (parts.length > 2) {
    parts.shift();
  }
  return parts.join('.');
};

export const getRequiredEnv = (name: 'USER_NAME' | 'PASSWORD'): string => {
  const value = process.env[name];

  if (!value) {
    throw new Error(`${name} environment variable is required`);
  }

  return value;
};

export const acceptCookieBanner = async (page: Page): Promise<void> => {
  await page
    .getByRole('button', { name: 'Accept all' })
    .or(page.getByRole('button', { name: 'I understand' }))
    .click({ timeout: 5000 })
    .catch(() => undefined);
};

const expectSignedIn = (page: Page): Promise<void> =>
  expect(
    page
      .getByRole('link', { name: /profile/i })
      .or(page.getByRole('button', { name: 'Profile settings' }))
      .or(page.getByRole('tab', { name: 'You' }))
      .first(),
  ).toBeVisible({ timeout: 20000 });

// daily-api's sign-in proof (src/common/signInProof.ts): accounts listed in its
// remote config sign in with this header instead of a Turnstile token, which
// headless browsers on CI runners never get.
const signInProof = (secret: string, email: string): string => {
  const timestamp = Math.floor(Date.now() / 1000);
  const nonce = randomBytes(16).toString('base64url');
  const signature = createHmac('sha256', secret)
    .update(`v0:${timestamp}:${nonce}:${email.trim().toLowerCase()}`)
    .digest('hex');
  return `${timestamp}.${nonce}.${signature}`;
};

export const login = async (page: Page): Promise<void> => {
  // The site opens modals by itself, such as a streak milestone or an unlocked
  // achievement, and one covers whatever the test clicks next. No test opens a
  // modal, so close any that shows up. Another can open as one closes, so check
  // again on each retry rather than wait for none to be left.
  await page.addLocatorHandler(
    page.locator('.ReactModal__Content').last(),
    () => page.keyboard.press('Escape'),
    { noWaitAfter: true },
  );
  // Logged-out visitors to / get the landing page, whose "Log in" is a link to
  // this page, so go straight to it. Signed-in visitors leave it for the feed.
  await page.goto('/onboarding?action=login');
  await acceptCookieBanner(page);

  const emailButton = page.getByRole('button', { name: 'Continue with email' });

  if (!(await emailButton.isVisible({ timeout: 10000 }).catch(() => false))) {
    return;
  }

  const proofSecret = process.env.SIGN_IN_PROOF_SECRET;
  if (proofSecret) {
    const email = getRequiredEnv('USER_NAME');
    // page.request shares the page's cookies, so the session lands in the
    // browser as it would from the form.
    const response = await page.request.post(
      `${process.env.API_URL || 'https://api.daily.dev'}/auth/sign-in/email`,
      {
        headers: {
          origin: new URL(page.url()).origin,
          'x-sign-in-proof': signInProof(proofSecret, email),
        },
        data: {
          email,
          password: getRequiredEnv('PASSWORD'),
          rememberMe: false,
        },
      },
    );
    expect(response.status(), 'sign-in with a proof').toBe(200);
    await page.goto('/');
    await expectSignedIn(page);
    return;
  }

  await emailButton.click();

  // Scope the submit to the auth form, the page header keeps its own "Log in".
  const loginForm = page.locator('form').filter({
    has: page.getByRole('textbox', { name: 'Password' }),
  });

  await loginForm
    .getByRole('textbox', { name: 'Email' })
    .fill(getRequiredEnv('USER_NAME'));
  await loginForm
    .getByRole('textbox', { name: 'Password' })
    .fill(getRequiredEnv('PASSWORD'));
  // The form refuses to submit until Turnstile has written its token into
  // the hidden field it adds to the form.
  await expect(
    loginForm.locator('input[name="cf-turnstile-response"]'),
  ).toHaveValue(/.+/, { timeout: 20000 });
  await loginForm.getByRole('button', { name: 'Log in' }).click();

  await expectSignedIn(page);
};
