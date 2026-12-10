# Playwright E2E Tests

- Tests run against live production (`https://daily.dev`) unless `BASE_URL` is set, logged in with `USER_NAME`/`PASSWORD` from a git-ignored `.env` (GitHub secrets in CI). Never hardcode credentials.
- The project matrix includes Pixel 5 and iPhone 12, so the same element often differs by viewport. Use `.or()` to accept both variants.
- CI runs on Vercel deployment success of `main` (`.github/workflows/e2e-tests.yml`); the `playwright-report` artifact on the Actions run has traces and screenshots for failures.
- `page-weight.spec.ts` runs only in the `weight` project, which opens its own contexts at fixed viewports (`tests/weight/collect.ts`). On a pull request `.github/workflows/page-weight.yml` runs it with `WEIGHT_BASELINE_URL` against the preview's daily.dev domain (the API rejects `*.vercel.app` origins), next to `weight/manifest.mjs`, which reads every route's JS and CSS from the build manifest. Only that manifest diff fails a check: two builds of the same commit match it to the byte uncompressed, while page loads vary with the routes the feed links to, because Next.js runs the chunks of prefetched routes.
