# Developer Guide

This guide covers local setup, repository architecture, environment configuration, build/test/lint workflows, and debugging tips for the `daily.dev` apps monorepo (`dailydotdev/apps`).

For AI coding conventions and package-specific gotchas, see [AGENTS.md](AGENTS.md) and the individual `AGENTS.md` files under `packages/`. For contribution guidelines, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Table of Contents

- [Local Setup Guide](#local-setup-guide)
- [Folder and Code Structure](#folder-and-code-structure)
- [Environment Variables](#environment-variables)
- [Build, Test, and Lint Instructions](#build-test-and-lint-instructions)
- [Debugging Tips](#debugging-tips)

## Local Setup Guide

### Prerequisites

- **Node.js**: `v24.22.1` (pinned in [`.nvmrc`](.nvmrc) and the root `package.json` `volta` field).
- **pnpm**: `10.33.4` (pinned via `packageManager` in [`package.json`](package.json)).
- **Optional tools**:
  - **Docker and Docker Compose**: Required only if running the local API, PostgreSQL, and Redis stack via [`docker-compose.yml`](docker-compose.yml).
  - **Chromium / Chrome**: Required for loading the unpacked browser extension or running Playwright E2E tests.

### 1. Install Node.js, pnpm, and Dependencies

Run the following commands from the repository root:

```bash
nvm use
corepack enable
corepack prepare pnpm@10.33.4 --activate
pnpm install
```

> **Supply-chain hardening note:** [`pnpm-workspace.yaml`](pnpm-workspace.yaml) sets `minimumReleaseAge: 10080` (a 7-day cooldown on newly published package versions) and `blockExoticSubdeps: true`. Keep using the pinned `pnpm` version (`10.33.4`) so these protections remain active.

### 2. Git Worktree Setup (Optional)

If you work with linked git worktrees, gitignored local files listed in [`.worktreeinclude`](.worktreeinclude) (`packages/webapp/.env.local` and `packages/webapp/certificates/`) are copied from your main checkout automatically during `pnpm install` (via the `prepare` script) or on demand via:

```bash
pnpm worktree:setup
```

### 3. Run Applications Locally

#### Webapp (`packages/webapp`)

The Next.js web application runs on port `5002`. Choose the dev command that matches your local API and TLS setup:

- **Local Open-Source / No-TLS Mode (Recommended for external contributors):**
  Runs Next.js over HTTP on port `5002` with `NEXT_PUBLIC_API_URL=http://localhost:5000` and `NEXT_PUBLIC_DOMAIN=localhost`:

  ```bash
  pnpm --filter webapp dev:oss
  ```

  Or with Turbopack:

  ```bash
  pnpm --filter webapp dev:oss:turbo
  ```

- **HTTPS Mode (Internal local domain setup):**
  Uses local TLS certificates in `packages/webapp/certificates/` (`adhoc-server.key`, `adhoc-server.crt`, `root_ca.crt`) and the `.env` defaults (`https://api.local.fylla.dev`):

  ```bash
  pnpm --filter webapp dev
  ```

  Or with Turbopack:

  ```bash
  pnpm --filter webapp dev:turbo
  ```

- **Plain HTTP Mode (Using `.env` / `.env.local` values without TLS):**

  ```bash
  pnpm --filter webapp dev:notls
  ```

#### Browser Extension (`packages/extension`)

Start the Rspack watcher targeting Chrome:

```bash
pnpm --filter extension dev
```

Load the unpacked extension in Chrome:

1. Open `chrome://extensions/`.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select `packages/extension/dist/chrome`.
4. Disable the production `daily.dev` browser extension while testing locally to avoid conflicts.

#### Storybook (`packages/storybook`)

Start the Storybook component workbench on port `6006`:

```bash
pnpm --filter @dailydotdev/storybook dev
```

#### Local Backend Services (Optional)

[`docker-compose.yml`](docker-compose.yml) defines `daily-redis` (port `6379`), `daily-postgres` (port `5432`), and `daily-api` (port `5000`, using image `us.gcr.io/daily-ops/daily-api`):

```bash
docker compose up
```

## Folder and Code Structure

This repository is a `pnpm` monorepo configured via [`pnpm-workspace.yaml`](pnpm-workspace.yaml).

```text
apps/
├── .circleci/                   # CircleCI pipeline definitions
├── .github/                     # PR template and GitHub Actions workflows
├── .vscode/                     # Recommended VS Code workspace and settings
├── docs/                        # Feature and architecture notes
├── oxlint-plugins/              # ESLint compatibility bridge for oxlint
├── patches/                     # pnpm patches (graphql-request, react-markdown, @tippyjs/react)
├── scripts/                     # CI lint, strict typecheck guard, worktree and build scripts
└── packages/
    ├── eslint-rules/            # Custom lint rules (no-custom-color, no-raw-button-class)
    ├── extension/               # Browser extension (Rspack, manifest v3/v2, newtab, companion)
    ├── playwright/              # Playwright E2E test suite
    ├── shared/                  # Shared UI, hooks, contexts, GraphQL, and design system
    ├── storybook/               # Component stories and browser/feature mocks
    └── webapp/                  # Next.js web application
```

### Workspace Packages

| Package | Workspace Name | Purpose and Key Directories |
| --- | --- | --- |
| `packages/shared` | `@dailydotdev/shared` | Shared React components (`src/components/`), domain features (`src/features/`), hooks (`src/hooks/`), contexts (`src/contexts/`), GraphQL operations and hand-written types (`src/graphql/`), design system tokens (`tailwind/`, `src/styles/`), SVG sprite tooling (`iconSprite.js`, `iconSpriteLoader.js`), and persisted GraphQL extraction (`scripts/persistedDocuments.js`). |
| `packages/webapp` | `webapp` | Next.js 16 application using the Pages Router (`pages/`). `app/` exists only for the Serwist service worker (`app/sw.ts`) and `app/not-found.tsx`. Contains SEO config (`next-seo.ts`, `lib/seo.ts`), markdown routes for agents (`lib/markdownRoutes.ts`), API routes (`pages/api/`), and static assets under `public/app/assets/`. |
| `packages/extension` | `extension` | Browser extension built with Rspack (`rspack.config.js`). Uses single-shell state navigation (`src/newtab/App.tsx` + `ExtensionContext`) with no router, background service worker (`src/background/`), companion/content/frame scripts (`src/companion/`, `src/content/`, `src/frame/`, `src/ping/`, `src/embedTargetReady/`), multi-browser manifest (`src/manifest.json`), and locales (`public/_locales/`). |
| `packages/storybook` | `@dailydotdev/storybook` | Vite-powered Storybook (`stories/`, `.storybook/`) with mocked GrowthBook, Next router, and extension APIs (`mock/`). |
| `packages/playwright` | `@dailydotdev/playwright` | Playwright E2E tests (`tests/`, `playwright.config.ts`) covering desktop and mobile viewports. |
| `packages/eslint-rules` | `@dailydotdev/eslint-plugin-daily-dev-eslint-rules` | Custom rules enforcing semantic design tokens (`no-custom-color`) and button primitives (`no-raw-button-class`). |

### Key Architecture Conventions

- **No barrel imports**: Always import directly from source files rather than barrel `index.ts` files.
- **GraphQL operations**: Queries and mutations are hand-typed in `packages/shared/src/graphql/` (no codegen). Production builds replace static top-level `const` operations with SHA-256 hashes (`packages/shared/scripts/persistedDocuments.js`), so do not construct GraphQL documents dynamically inside functions.
- **Data fetching**: Queries are defined as options-creator functions (`*QueryOptions`) spread into TanStack Query's `useQuery`. Shell-level logged-in state is consolidated in `SHELL_STATE_QUERY` (`packages/shared/src/graphql/shellState.ts`).
- **Design system**: Use semantic Tailwind tokens (`text-primary`, `bg-surface-float`, `border-border-subtlest-tertiary`) and `typo-*` classes only. Raw hex or palette colors are blocked by `no-custom-color`; one-off values go in `packages/shared/src/styles/custom.ts`.
- **Feature flags**: GrowthBook flags are defined in `packages/shared/src/lib/featureManagement.ts`. Never default an experiment flag to `true`.

## Environment Variables

Environment configuration is scoped per package:

- **`packages/webapp/.env`**: Default development variables (override locally in gitignored `packages/webapp/.env.local`).
- **`packages/extension/.env` and `packages/extension/.env.production`**: Loaded by Rspack (`packages/extension/rspack.config.js`) depending on `NODE_ENV`.
- **`packages/playwright/.env`**: Gitignored credentials and target URL loaded by `packages/playwright/playwright.config.ts`.

### Core Application Variables (`NEXT_PUBLIC_*`)

| Variable | Used By | Description |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `webapp`, `extension`, `shared` | Base URL for the daily.dev API (e.g., `http://localhost:5000` or `https://api.local.fylla.dev`). |
| `NEXT_PUBLIC_SUBS_URL` | `webapp`, `extension`, `shared` | WebSocket endpoint for GraphQL subscriptions (e.g., `wss://api.local.fylla.dev/graphql`). |
| `NEXT_PUBLIC_DOMAIN` | `webapp`, `extension`, `shared` | Cookie domain. Setting `localhost` enables `/api/*` proxy rewrites in `next.config.ts` to avoid CORS issues locally. |
| `NEXT_PUBLIC_WEBAPP_URL` | `webapp`, `extension`, `shared` | Webapp origin or base path (`/` in webapp `.env`; full URL in extension `.env`). |
| `NEXT_PUBLIC_SITE_ORIGIN` | `webapp` | Override for canonical marketing/site origin in SEO metadata (`packages/webapp/lib/seo.ts`). |
| `NEXT_PUBLIC_CDN_ASSET_PREFIX` | `webapp`, `shared` | CDN prefix (`assetPrefix` in `next.config.ts`) for static assets. |
| `NEXT_PUBLIC_EXPERIMENTATION_KEY` | `webapp`, `extension`, `shared` | GrowthBook client key for client-side feature flags and experiments. |
| `NEXT_PUBLIC_GB_DEV_MODE` | `webapp`, `shared` | Set to `'true'` to enable GrowthBook dev mode. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | `webapp`, `shared` | Google OAuth / One Tap client ID. |
| `NEXT_PUBLIC_SLACK_CLIENT_ID` | `webapp`, `extension` | Slack integration OAuth client ID. |
| `NEXT_PUBLIC_TURNSTILE_KEY` | `webapp`, `shared` | Cloudflare Turnstile site key (defaults to Cloudflare's test key in `packages/webapp/.env`). |
| `NEXT_PUBLIC_PADDLE_TOKEN` | `webapp`, `extension`, `storybook`, `shared` | Paddle client token for web billing. |
| `NEXT_PUBLIC_PADDLE_ENVIRONMENT` | `webapp`, `shared`, `storybook` | Paddle environment (e.g., sandbox vs. production). |
| `NEXT_PUBLIC_ONESIGNAL_APP_ID` | `webapp`, `extension`, `shared` | OneSignal push notification app ID. |
| `NEXT_PUBLIC_INTERCOM_APP_ID` | `webapp` | Intercom messenger app ID. |
| `NEXT_PUBLIC_IUBENDA_SITE_ID` | `webapp` | Iubenda site ID for consent management. |
| `NEXT_PUBLIC_IUBENDA_POLICY_ID` | `webapp`, `shared` | Iubenda cookie policy ID. |
| `NEXT_PUBLIC_DAILY_EXTENSION_ID` | `webapp`, `shared` | Fallback browser extension ID baked into the webapp build. |
| `NEXT_PUBLIC_CHAT_WS_URL` | `extension`, `shared` | WebSocket URL for real-time chat. |
| `NEXT_PUBLIC_CHAT_MOCK` | `storybook`, `shared` | Enables mocked chat behavior (`'true'` in Storybook). |

### Build, Server, Extension, and E2E Variables

| Variable | Used By | Description |
| --- | --- | --- |
| `TARGET_BROWSER` | `extension` | Extension build target (`chrome`, `firefox`, `opera`, `edge`) set in `rspack.config.js`. |
| `NODE_ENV` | All | Standard Node environment (`development`, `production`, `test`). Required as `NODE_ENV=test` when invoking Jest outside package scripts. |
| `EXTENSION_ID_CHROME` / `EXTENSION_ID_EDGE` / `EXTENSION_ID_OPERA` | `webapp` | Extension IDs allowed in `frame-ancestors` CSP headers for `/embed/mf` and YouTube embeds. |
| `PERSISTED_QUERIES_SECRET` | `webapp`, `extension` release | Secret used by `packages/shared/scripts/registerPersistedDocuments.js` to register GraphQL documents before production builds. |
| `PERSISTED_QUERIES_URL` | `shared` scripts | Explicit API URL for registering persisted GraphQL queries (defaults to `${NEXT_PUBLIC_API_URL}/persisted-queries`). |
| `GROWTHBOOK_CLIENT_KEY` | `webapp` | Server-side GrowthBook client key for SSR/middleware feature evaluation. |
| `GROWTHBOOK_API_HOST` | `shared` | Overrides the default GrowthBook API host (`https://cdn.growthbook.io`) on the server. |
| `AGENT_ACCESS_TOKEN_SECRET` | `webapp` | HMAC secret verifying `ddm_` JWT tokens for agent markdown endpoints (`packages/webapp/lib/agentMarkdownAccess.ts`). |
| `APP_ORIGIN_AUTH` | `webapp` | Shared secret header (`x-app-origin-auth`) checked by `next.config.ts` in production. |
| `ANALYZE` | `webapp` | Set to `'true'` to run `@next/bundle-analyzer`. |
| `SOURCE_MAPS` | `webapp` | Set to `'true'` to enable `productionBrowserSourceMaps` in Next.js. |
| `BASE_URL` | `playwright` | Target URL for E2E tests (defaults to `https://daily.dev`). |
| `USER_NAME` / `PASSWORD` | `playwright` | Credentials for authenticated Playwright E2E specs (store in gitignored `packages/playwright/.env`, never commit). |

## Build, Test, and Lint Instructions

### Linting and Formatting

The repository uses `oxlint` (with custom JS plugins and ESLint compatibility rules) and `oxfmt`, configured at the root in [`.oxlintrc.json`](.oxlintrc.json) and [`.oxfmtrc.json`](.oxfmtrc.json).

```bash
# Check lint and formatting per package (zero warnings allowed)
pnpm --filter @dailydotdev/shared lint
pnpm --filter webapp lint
pnpm --filter extension lint

# Auto-fix lint issues and format code
pnpm --filter @dailydotdev/shared lint:fix
pnpm --filter webapp lint:fix
pnpm --filter extension lint:fix
```

> **Note:** Use `eslint-disable-next-line` directives (never `oxlint-disable`) when a suppression is strictly necessary.

### Type Checking

Type checking runs on TypeScript 7's native compiler (`typescript7`), while `typescript` 5.x remains installed for Next.js, Rspack, Storybook, and editor tooling.

```bash
# Full non-strict typecheck across shared, webapp, and extension
pnpm typecheck

# Typecheck a single package
pnpm --filter @dailydotdev/shared typecheck
pnpm --filter webapp typecheck
pnpm --filter extension typecheck

# Strict typecheck guard for changed .ts/.tsx files (also bans @ts-ignore and @ts-nocheck)
pnpm typecheck:strict:changed

# Full strict typecheck report (note: package-wide strict mode has pre-existing backlog)
pnpm typecheck:strict:report
```

### Unit and Integration Tests (Jest + SWC)

Each app package runs Jest using the shared SWC transformer (`packages/shared/jest.transform.js`). Note that `pretest` runs `lint` automatically in each package.

```bash
pnpm --filter @dailydotdev/shared test
pnpm --filter webapp test
pnpm --filter extension test
```

If you modify anything in `packages/shared`, also run `pnpm --filter webapp test` and `pnpm --filter webapp typecheck` to catch cross-package regressions.

### End-to-End Tests (Playwright)

```bash
# Install Playwright browser binaries (first time)
pnpm --filter @dailydotdev/playwright install-deps

# Run E2E tests
pnpm test:e2e
pnpm test:e2e:headed
pnpm test:e2e:ui
```

### Production Builds

```bash
# Webapp production build (uses webpack; avoid running while `next dev` is active)
pnpm --filter webapp build
pnpm --filter webapp start

# Webapp production build with Turbopack or ignoring local TLS errors
pnpm --filter webapp build:turbo
pnpm --filter webapp build:notls

# Browser extension production build (outputs packages/extension/dist/chrome and chrome.zip)
pnpm --filter extension build

# Storybook static build
pnpm --filter @dailydotdev/storybook build
```

## Debugging Tips

- **Jest SWC Temporal Dead Zone (TDZ) errors**: `packages/shared/jest.transform.js` compiles TypeScript/JSX with SWC, where module exports are live getters. Reading an export before its module finishes evaluating throws a `ReferenceError`. Inside `jest.mock` factories, copy exports using `Object.getOwnPropertyDescriptors(jest.requireActual(...))` instead of object spreading (`...jest.requireActual(...)`), and declare factory helpers with `function` rather than `const`.
- **Direct Jest CLI invocations**: Running `jest` directly outside `pnpm --filter <pkg> test` requires `NODE_ENV=test`; otherwise React and React Testing Library execute in production mode.
- **Don't run `build` alongside `dev`**: Running `pnpm --filter webapp build` while `next dev` is running overwrites `.next` artifacts and breaks hot reload. Stop the dev server before running a production build.
- **Local HTTPS and CORS issues**: `pnpm --filter webapp dev` requires TLS certificates in `packages/webapp/certificates/` and local host entries (`local.fylla.dev`). Use `pnpm --filter webapp dev:oss` to run over HTTP on `localhost:5002`, where `next.config.ts` automatically proxies `/api/*` requests to `NEXT_PUBLIC_API_URL` when `NEXT_PUBLIC_DOMAIN=localhost`.
- **Extension conflicts in Chrome**: Always disable the production `daily.dev` Chrome Web Store extension when testing `packages/extension/dist/chrome`, because both extensions claim the New Tab override and inject content scripts.
- **Persisted GraphQL document failures**: If `persistedDocuments.spec.ts` fails or a production query fails with `PERSISTED_QUERY_NOT_FOUND`, ensure GraphQL documents are top-level `const` named operations (varying behavior via variables and `@include`/`@skip` rather than string builders). Queries carrying nested `Upload` inputs must have their input type listed in `UPLOAD_TYPES` inside `packages/shared/scripts/persistedDocuments.js`.
- **Editor and debugger setup**: Open [`.vscode/apps.code-workspace`](.vscode/apps.code-workspace) in VS Code for preconfigured `oxc.oxc-vscode` format-on-save, Tailwind CSS IntelliSense, and Jest CodeLens runners (`firsttris.vscode-jest-runner`). Launch configurations for the webapp on port `5002` are also available in [`.claude/launch.json`](.claude/launch.json).
- **Playwright failure artifacts**: Use `pnpm test:e2e:ui` or `pnpm --filter @dailydotdev/playwright test:debug` to step through failing tests interactively, and run `pnpm --filter @dailydotdev/playwright report` to inspect traces, screenshots, and videos captured on failure.
