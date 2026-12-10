import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  loadOperationNames,
  measureLoad,
  VIEWPORTS,
  type LoadRecord,
} from './weight/collect';

// On a pull request (WEIGHT_BASELINE_URL set), the same logged-out pages load
// on the baseline and on BASE_URL so the report can diff them.
const outDir = path.resolve(__dirname, '../weight-results');
const baselineUrl = process.env.WEIGHT_BASELINE_URL;
const PRODUCTION_URL = 'https://daily.dev';

const write = (name: string, data: unknown): void => {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, name), JSON.stringify(data, null, 2));
};

// A post that is on the feed today, so both deployments open the same one.
const findPostPath = async (
  browser: import('@playwright/test').Browser,
  baseUrl: string,
): Promise<string | undefined> => {
  const page = await browser.newPage();
  await page.goto(`${baseUrl}/posts`, { waitUntil: 'load' });
  const href = await page
    .locator('a[href*="/posts/"][title]')
    .first()
    .getAttribute('href', { timeout: 20000 })
    .catch(() => null);
  await page.close();
  return href ? new URL(href, baseUrl).pathname : undefined;
};

test('page weight', async ({ browser, baseURL }) => {
  if (!baselineUrl) {
    test.skip(true, 'WEIGHT_BASELINE_URL is required');
    return;
  }
  test.setTimeout(15 * 60 * 1000);
  const target = baseURL ?? PRODUCTION_URL;
  const operationNames = await loadOperationNames(baselineUrl);

  const postPath = await findPostPath(browser, baselineUrl);
  const paths = ['/posts', ...(postPath ? [postPath] : []), '/tags/webdev'];
  // Same shape as tracking.setup.ts, so analytics can tell test traffic apart.
  const deviceId = `e2etest${Date.now()}w`;
  const loads: Record<'baseline' | 'head', LoadRecord[]> = {
    baseline: [],
    head: [],
  };
  for (const pagePath of paths) {
    for (const [side, origin] of [
      ['baseline', baselineUrl],
      ['head', target],
    ] as const) {
      loads[side].push(
        await measureLoad({
          browser,
          url: `${origin}${pagePath}`,
          viewport: VIEWPORTS[0],
          deviceId,
          operationNames,
        }),
      );
    }
  }
  write('loads.json', loads);
});
