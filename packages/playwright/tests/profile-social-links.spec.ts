import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * This is the only spec in the package that writes to the shared CI account,
 * and it runs against live production. Cleanup removes every `dailydev-e2e-*`
 * link on the account, so a run that failed before cleaning up is tidied by
 * the next one. Production builds drop `data-testid`, so everything here is
 * found by role, label, id or text.
 */
const E2E_LINK = /^https:\/\/github\.com\/dailydev-e2e-\d+$/;

const openProfileSettings = async (page: Page): Promise<void> => {
  await page.goto('/settings/profile');

  // The links section stays disabled until the profile query settles, so the
  // list is only trustworthy once the input is enabled.
  await expect(page.locator('[id^="socialLinkUrl"]')).toBeEnabled({
    timeout: 20000,
  });
};

const removeE2eLinks = async (page: Page): Promise<void> => {
  await openProfileSettings(page);

  const links = page.getByText(E2E_LINK);
  const count = await links.count();
  if (count === 0) {
    return;
  }

  // A row holds its URL and its own remove button; the deepest element with
  // both is the row, and it comes last in document order.
  const lastRow = page
    .locator('div', { has: links })
    .filter({ has: page.getByRole('button', { name: 'Remove link' }) })
    .last();
  for (let removed = 0; removed < count; removed += 1) {
    await lastRow.getByRole('button', { name: 'Remove link' }).click();
  }
  await expect(links).toHaveCount(0);

  await page.getByRole('button', { name: 'Save' }).click();
  await page.waitForURL(
    (currentUrl) => !currentUrl.pathname.startsWith('/settings/profile'),
    { timeout: 20000 },
  );
};

// Signing in, saving and cleaning up can outlast the default 30s.
test.describe.configure({ timeout: 90000 });

test.skip(
  !process.env.USER_NAME || !process.env.PASSWORD,
  'Credentials are required',
);
test.skip(
  ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
  'Run the mutating profile regression once',
);

test('persists a pasted GitHub link when saving without clicking Add', async ({
  page,
}) => {
  const handle = `dailydev-e2e-${Date.now()}`;
  const typedUrl = `github.com/${handle}`;
  const savedUrl = `https://github.com/${handle}`;
  const savedLink = page.locator(`a[aria-label="GitHub"][href="${savedUrl}"]`);

  await login(page);

  try {
    await openProfileSettings(page);
    await page.locator('[id^="socialLinkUrl"]').fill(typedUrl);
    await page.getByRole('button', { name: 'Save' }).click();

    await page.waitForURL(
      (currentUrl) => !currentUrl.pathname.startsWith('/settings/profile'),
      { timeout: 20000 },
    );
    await expect(savedLink).toBeVisible();

    await page.reload();
    await expect(savedLink).toBeVisible();
  } finally {
    await removeE2eLinks(page);
  }
});
