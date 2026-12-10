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

export const login = async (page: Page): Promise<void> => {
  // Logged-out visitors to / get the landing page, whose "Log in" is a link to
  // this page, so go straight to it. Signed-in visitors leave it for the feed.
  await page.goto('/onboarding?action=login');
  await acceptCookieBanner(page);

  const emailButton = page.getByRole('button', { name: 'Continue with email' });

  if (!(await emailButton.isVisible({ timeout: 10000 }).catch(() => false))) {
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

  await expect(
    page
      .getByRole('link', { name: /profile/i })
      .or(page.getByRole('button', { name: 'Profile settings' }))
      .or(page.getByRole('tab', { name: 'You' })),
  ).toBeVisible({ timeout: 20000 });
};
