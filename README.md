<div align="center">
  <h1>daily.dev App Suite</h1>
  <strong>Everything you see on daily.dev 👀</strong>
</div>
<br>

<p align="center">
  <a href="https://circleci.com/gh/dailydotdev/apps">
    <img src="https://img.shields.io/circleci/build/github/dailydotdev/apps/**master**.svg" alt="Build Status">
  </a>
  <a href="https://github.com/dailydotdev/apps/blob/master/LICENSE">
    <img src="https://img.shields.io/github/license/dailydotdev/apps.svg" alt="License">
  </a>
  <a href="https://stackshare.io/daily/daily">
    <img src="http://img.shields.io/badge/tech-stack-0690fa.svg?style=flat" alt="StackShare">
  </a>
  <a href="https://github.com/dailydotdev/apps/actions/workflows/e2e-tests.yml">
    <img src="https://github.com/dailydotdev/apps/actions/workflows/e2e-tests.yml/badge.svg?branch=main" alt="E2E Tests">
  </a>
</p>

This monorepo contains daily.dev's application suite. The repo includes the web app and the extension, along with shared components for the two.
By using a monorepo approach, we can easily share code and maintain consistency across the different parts of the application suite.
The decision was made to allow faster iterations and to keep features parity in both platforms.

## Technologies

- Node v24.22.1 (a `.nvmrc` is presented for [nvm](https://github.com/nvm-sh/nvm) users).
- [pnpm](https://pnpm.io/workspaces) 10.33.4 for managing the monorepo and dependencies.

## Projects

### [packages](https://github.com/dailydotdev/apps/tree/main/packages)

contains a collection of smaller projects or libraries that are used across the daily.dev application suite. Here's a brief overview of each package mentioned:

- ### [eslint-rules](https://github.com/dailydotdev/apps/tree/main/packages/eslint-rules)

  A custom ESLint plugin that defines a set of rules for the project, including a rule to enforce consistent color usage.

- ### [extension](https://github.com/dailydotdev/apps/tree/main/packages/extension)

  The browser extension project. Includes webpack configuration for browser extensions and the dedicated components just for the extension.

- ### [shared](https://github.com/dailydotdev/apps/tree/main/packages/shared)

  The main project contains most of the components used in the applications. Every component that needs to be used on both platforms should be placed in this project. This includes the design system components, custom hooks, and many more.

- ### [storybook](https://github.com/dailydotdev/apps/tree/main/packages/storybook)

  The Storybook configuration for the project, used to develop and showcase UI components in isolation.

- ### [webapp](https://github.com/dailydotdev/apps/tree/master/packages/webapp)

  The web app project. This is a Next.js project and has more pages than the extension, such as a registration page, post page, profile page, etc. For more information [click here](https://github.com/dailydotdev/apps/tree/master/packages/webapp).

## Want to Help?

So you want to contribute to daily.dev app suite and make an impact, we are glad to hear it. :heart_eyes:

Before you proceed, please review our project documentation and community guidelines:

- [DEVELOPER.md](DEVELOPER.md) — Local setup guide, folder structure, environment variables, build/test/lint commands, and debugging tips.
- [CONTRIBUTING.md](CONTRIBUTING.md) — Fork and clone instructions, branch naming conventions, commit message style, and pull request process.
- [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) — Community standards and enforcement guidelines (Contributor Covenant v2.1).
- [GitHub Releases](https://github.com/dailydotdev/apps/releases) — Release notes and extension version history.

## Bootstrap Project

After cloning the project, please make sure to run the following commands to bootstrap the project:

```bash
nvm use
corepack enable
corepack prepare pnpm@10.33.4 --activate
pnpm install
```

New git worktrees get the gitignored local files listed in `.worktreeinclude` (the webapp's local env file and dev certificates) copied from the main checkout. Claude Code does this natively when it creates a worktree; for a plain `git worktree add`, `pnpm install` does it, or run `pnpm worktree:setup` in a worktree that already has `node_modules`. Add new local-only files to `.worktreeinclude` as plain paths, and never commit them.

## Dependency Supply-Chain Hardening

This repo delays newly published package versions for seven days via `minimumReleaseAge: 10080` in `pnpm-workspace.yaml`. Keep using the pinned pnpm version from `package.json`; older pnpm versions do not enforce this setting.

Keep `pnpm-lock.yaml` committed, use frozen-lockfile installs in CI, and avoid adding git or tarball dependencies unless they are reviewed explicitly. If an urgent dependency update must bypass the cooldown, add a temporary `minimumReleaseAgeExclude` entry in `pnpm-workspace.yaml`, review the package contents/provenance first, and remove the exception after the release ages out.

### Run Extension Locally

Example for Chrome:

- Run `pnpm --filter extension dev` in the root directory
- Open Chrome and go to `chrome://extensions/`
- Enable `Developer mode` in the top right corner
- Click on `Load unpacked` and select the `packages/extension/dist/chrome` folder
- The extension should be loaded and you should be able to see it in the extensions list
- Enable the extension, don't forget to disable it when you are done
- Disable the production extension if you have it installed as it might cause conflicts
