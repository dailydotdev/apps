import { test, expect, type Page } from '@playwright/test';
import { login } from './helpers';

/**
 * Write paths a deploy can break without any page failing to render (file
 * uploads broke this way when operations started going out by hash). Each
 * flow undoes itself and nothing here is visible to other people:
 * - bookmarks are private;
 * - the upload goes through the comment composer, which is never submitted,
 *   so the image is stored but attached to nothing.
 * Upvotes and comments notify the post's author, so they are left out until
 * the CI account has a post of its own to run them on.
 */

// A 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

// Signing in and loading the feed alone can take most of the default 30s.
test.describe.configure({ timeout: 90000 });

test.skip(
  !process.env.USER_NAME || !process.env.PASSWORD,
  'Credentials are required',
);
test.skip(
  ({ browserName, isMobile }) => browserName !== 'chromium' || isMobile,
  'Run the mutating smoke flows once',
);

const openPost = async (page: Page): Promise<void> => {
  await page.goto('/');
  const href = await page
    .locator('main a[href*="/posts/"][title]')
    .first()
    .getAttribute('href', { timeout: 20000 });
  expect(href).toBeTruthy();
  await page.goto(href as string);
  await expect(page.locator('#bookmark-post-btn')).toBeVisible({
    timeout: 20000,
  });
};

// Toggles a post action and checks the API kept it, by reloading.
const toggleAndVerify = async (
  page: Page,
  selector: string,
  pressed: boolean,
): Promise<void> => {
  const button = page.locator(selector);
  // Operations go out by hash, so the mutation is told apart by its response.
  const saved = page.waitForResponse(
    async (response) =>
      response.url().includes('/graphql') &&
      response.request().method() === 'POST' &&
      /"(addBookmarks|removeBookmark)"/.test(
        await response.text().catch(() => ''),
      ),
  );
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', `${pressed}`);
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(page.locator(selector)).toHaveAttribute(
    'aria-pressed',
    `${pressed}`,
    { timeout: 20000 },
  );
};

test.beforeEach(async ({ page }) => {
  await login(page);
});

test('bookmarks a post and removes the bookmark', async ({ page }) => {
  await openPost(page);
  const button = page.locator('#bookmark-post-btn');
  // A failed earlier run can leave the bookmark in place.
  if ((await button.getAttribute('aria-pressed')) === 'true') {
    await toggleAndVerify(page, '#bookmark-post-btn', false);
  }

  try {
    await toggleAndVerify(page, '#bookmark-post-btn', true);
  } finally {
    if (
      (await page
        .locator('#bookmark-post-btn')
        .getAttribute('aria-pressed')) === 'true'
    ) {
      await toggleAndVerify(page, '#bookmark-post-btn', false);
    }
  }
});

test('uploads an image from the comment composer', async ({ page }) => {
  await openPost(page);
  await page.locator('#comment-post-btn').click();
  const input = page.locator('input[name="content_upload"]').first();
  await expect(input).toBeAttached({ timeout: 20000 });

  // Playwright exposes no body for a multipart request with a file, and the
  // upload is the only GraphQL request sent as multipart.
  const uploaded = page.waitForResponse(
    async (response) =>
      response.url().includes('/graphql') &&
      ((await response.request().headerValue('content-type')) ?? '').startsWith(
        'multipart/form-data',
      ),
  );
  await input.setInputFiles({
    name: 'e2e-smoke.png',
    mimeType: 'image/png',
    buffer: PNG,
  });

  const response = await uploaded;
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.errors).toBeUndefined();
  expect(body.data.uploadContentImage).toMatch(/^https:\/\//);
});
