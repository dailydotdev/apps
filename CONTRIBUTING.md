# Contributing to daily.dev Apps

Thank you for your interest in contributing to `dailydotdev/apps`! We welcome bug reports, documentation improvements, and code contributions from the community.

By participating in this project, you agree to abide by our [Code of Conduct](CODE_OF_CONDUCT.md). For local environment setup, monorepo architecture, and test commands, see the [Developer Guide](DEVELOPER.md).

## Table of Contents

- [Before You Start](#before-you-start)
- [Fork and Clone Instructions](#fork-and-clone-instructions)
- [Branch Naming Conventions](#branch-naming-conventions)
- [Commit Message Style](#commit-message-style)
- [Code and Product Conventions](#code-and-product-conventions)
- [Pull Request Process](#pull-request-process)

## Before You Start

- **Search existing issues and pull requests** to see whether someone is already working on the topic or bug.
- **Open an issue first for substantial changes** (new features, architectural refactors, or breaking changes) so maintainers can align on design and scope before you invest time implementing them.
- **Keep scope focused**: smaller, single-purpose pull requests are faster to review and safer to merge.
- **License**: Contributions to this repository are licensed under the GNU Affero General Public License v3.0 ([LICENSE](LICENSE)).

## Fork and Clone Instructions

1. **Fork the repository** on GitHub by selecting **Fork** on [dailydotdev/apps](https://github.com/dailydotdev/apps).
2. **Clone your fork** locally and move into the project directory:

   ```bash
   git clone https://github.com/<your-username>/apps.git
   cd apps
   ```

3. **Add the upstream remote** so you can stay synced with `dailydotdev/apps`:

   ```bash
   git remote add upstream https://github.com/dailydotdev/apps.git
   git fetch upstream
   ```

4. **Set up your local development environment** by following the [Developer Guide](DEVELOPER.md#local-setup-guide) (`nvm use`, Corepack with `pnpm@10.33.4`, and `pnpm install`).
5. **Sync `main` before starting new work**:

   ```bash
   git checkout main
   git pull upstream main
   ```

## Branch Naming Conventions

Always create a dedicated branch from an up-to-date `main` branch (never commit directly to `main`, and avoid the reserved `cf` branch name):

```text
<type>/<short-kebab-case-description>
```

Common branch prefixes:

| Prefix | Use For | Example |
| --- | --- | --- |
| `feat/` | New features or enhancements | `feat/tag-filter-popover` |
| `fix/` | Bug fixes | `fix/comment-sort-state` |
| `docs/` | Documentation updates | `docs/update-developer-guide` |
| `chore/` | Maintenance, cleanup, or feature flag removal | `chore/remove-stale-flag` |
| `perf/` | Performance optimizations | `perf/lazy-feed-images` |
| `refactor/` | Code restructuring without behavior changes | `refactor/feed-card-header` |
| `test/` | Test additions or fixes | `test/profile-social-links` |

Create your branch with:

```bash
git checkout -b fix/comment-sort-state
```

## Commit Message Style

This repository follows [Conventional Commits](https://www.conventionalcommits.org/):

```text
<type>(<optional-scope>): <imperative lowercase summary>
```

### Guidelines

- **Type**: Use `feat`, `fix`, `chore`, `perf`, `docs`, `refactor`, `test`, `build`, or `ci`.
- **Scope (optional)**: Name the affected package or feature area in lowercase, such as `shared`, `webapp`, `extension`, `squads`, `sidebar`, `auth`, or `markdown`.
- **Subject line**: Use the imperative mood in lowercase without a trailing period (for example, `fix(shared): keep recruiter job file uploads working with persisted documents`).
- **Body (optional)**: Explain *why* the change was made when the reasoning is not obvious from the diff, rather than adding explanatory prose comments above code.

### Examples from Project History

```text
feat(feed-explain): show the click predictor's score on a feed it orders
fix(shared): keep the text of GraphQL documents that upload files
perf(shared): serve feed images at their displayed size
chore: remove streak_improvements feature flag
build(extension): version 3.47.28
```

## Code and Product Conventions

Keep these house rules in mind when writing code (see [AGENTS.md](AGENTS.md) for the complete reference):

- **American English**: All user-facing copy, labels, placeholders, `aria-label` values, toasts, error messages, and documentation must use American English (for example, `color`, `behavior`, `favorite`, `center`, `customize`).
- **Direct imports**: Import from source files directly; do not import through or add barrel `index.ts` files.
- **Design tokens**: Use semantic Tailwind tokens (`text-primary`, `bg-surface-float`, `typo-*`) instead of raw colors or hex values (`no-custom-color`).
- **GraphQL documents**: Keep queries and mutations as top-level `const` named operations so persisted-document extraction works in production builds, and update hand-written GraphQL TypeScript types alongside query edits.
- **Feature flags**: Never default a GrowthBook experiment flag to `true` in `packages/shared/src/lib/featureManagement.ts`.
- **Tests**: Add focused unit or component tests for bug fixes and new behavior that catch real regressions without duplicating existing coverage.

## Pull Request Process

### 1. Run Local Verification

Before pushing your branch, run linting, formatting, type checking, and tests for the packages you touched:

```bash
# Lint and format check (or use `lint:fix` to auto-format)
pnpm --filter @dailydotdev/shared lint
pnpm --filter webapp lint
pnpm --filter extension lint

# Typecheck (full non-strict check + strict check on changed files)
pnpm typecheck
pnpm typecheck:strict:changed

# Unit tests for affected packages
pnpm --filter @dailydotdev/shared test
pnpm --filter webapp test
pnpm --filter extension test
```

> **Important:** If you changed anything in `packages/shared`, run `pnpm --filter webapp test` and `pnpm --filter webapp typecheck` as well. Cross-package tests in `webapp` validate shared DOM output and can fail silently otherwise.

### 2. Push and Open a Pull Request

Push your branch to your fork and open a pull request targeting `dailydotdev/apps` `main`:

```bash
git push -u origin <your-branch-name>
```

Fill out the [Pull Request Template](.github/pull_request_template.md) completely:

- **Changes**: Summarize what changed and include screenshots or screen recordings for UI changes.
- **Events**: Note any new or updated analytics tracking events.
- **Experiment**: Document any new GrowthBook experiment flags (experiments require approval before merging).
- **Manual Testing**: Complete the sanity checks for affected packages (`webapp`, `extension`, companion) and responsive breakpoints (`MobileL` 420px, `Tablet` 656px, `Laptop` 1020px, plus iOS/Android when relevant).

### 3. CI Checks and Code Review

Every pull request runs automated CI jobs configured in [`.circleci/config.yml`](.circleci/config.yml):

- `lint` (`oxlint --max-warnings 0` and `oxfmt --check`)
- `typecheck_webapp` (TypeScript 7 typecheck across `shared`, `webapp`, and `extension`)
- `typecheck_strict_changed` (strict TypeScript check on modified `.ts`/`.tsx` files)
- `test_shared`, `test_webapp`, and `test_extension`
- `build_extension`

Maintain responsiveness to reviewer feedback, avoid force-pushing after review has started unless requested (or keep commit history clean per reviewer preference), and avoid editing `pnpm-lock.yaml` unless you intentionally updated dependencies using the pinned `pnpm` version (`10.33.4`). Once all required checks pass and a maintainer approves the PR, it will be merged into `main`.
