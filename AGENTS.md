# AGENTS.md

Gotchas and house conventions the code does not make obvious.

## Repo

pnpm monorepo for the daily.dev app suite:

- `packages/webapp`: Next.js Pages Router, not App Router (`app/` exists only for the service worker and the not-found page), deployed on Vercel.
- `packages/extension`: Chrome/Edge/Opera extension.
- `packages/shared`: components, hooks, GraphQL, design system. Code used by both surfaces lives here.
- Lint and format with oxlint and oxfmt, configured once at the root (`.oxlintrc.json`, `.oxfmtrc.json`). Plugins oxlint lacks natively (testing-library, jest-dom, tailwindcss, sort-exports) load as `jsPlugins`; `import/order` loads as `import-js/order`, and `naming-convention` and `consistent-return` come from `oxlint-plugins/eslint-compat.mjs`, so their directives use the `eslint-compat/` prefix. Suppress with `eslint-disable-next-line` directives, never `oxlint-disable`.
- Storybook is designer territory: Vercel deploys it from `main` when `packages/storybook` or `packages/shared` changes, and as a PR preview only when the branch touches `packages/storybook` (`scripts/vercel-ignore-build.sh`, which also skips webapp builds for changes the webapp never reads), and it has no CI job, no strict typecheck, and `.gitattributes` collapses its diffs on GitHub. Don't add checks for it.
- Storybook's GrowthBook mock renders every unpinned flag as on. Pin the real values with `FeatureOverrides` (`packages/storybook/mock/GrowthBookProvider.tsx`) before a story claims to show production.

## Verification

- Jest run outside the package scripts needs `NODE_ENV=test`, otherwise React/RTL run as a production build.
- Jest compiles with SWC (`packages/shared/jest.transform.js`). Exports are live getters, so reading one before its module finishes evaluating throws a TDZ error instead of returning `undefined`. In `jest.mock` factories, copy `Object.getOwnPropertyDescriptors(jest.requireActual(...))` rather than spreading the actual module, and declare helpers a factory calls as `function`s, not `const`s.
- Don't run `build` while a dev server runs; it breaks hot reload.
- Run `node ./scripts/typecheck-strict-changed.js` on changed `.ts`/`.tsx` files; package-wide strict tsc has unrelated backlog.
- The Vercel build skips type checking; the CI `typecheck_webapp` job is the only full tsc of shared, webapp and extension, so after shared changes run `pnpm --filter webapp typecheck` before pushing.
- Typechecks run on TypeScript 7 (the native compiler, root `typescript7` alias), a few seconds per package. The packages' own `typescript` 5.x stays for Next.js, rspack, Storybook and editors, which need its JS API; keep tsconfigs valid for both.
- After changing a shared component, run `pnpm --filter webapp test` too. Cross-package tests assert DOM structure and break silently otherwise.

## Conventions

- Write code that reads like the surrounding code: match its comment density, naming, and idioms. The reasoning behind a fix goes in the commit message, not a comment above the code.
- Tests exist to catch real regressions, not to raise coverage. Skip tests that duplicate an existing one or assert implementation details that break on harmless refactors.
- This repo is public: keep internal metrics (user counts, distributions, percentiles), individual users' stats and staffing matters out of code, comments, commits and PR descriptions.
- Import from source files, never through barrel `index.ts` files, and don't add new barrels.
- Queries are options-creator functions spread into `useQuery` (see `packages/shared/src/hooks/AGENTS.md`). Page or feature scoped state uses `createContextProvider` from `lib/createContextProvider.tsx` (see `contexts/ActivePostContext.tsx`).
- GraphQL has no codegen. Types in `packages/shared/src/graphql/types.ts` and the domain files are hand-written; update them with the query you edit.
- Every `application/ld+json` block goes through `toJsonLd` (`packages/webapp/lib/seo.ts`), never `JSON.stringify`: user text containing `</script>` would break out of the tag.
- Production builds send GraphQL documents by hash, and only a top-level `const` holding one named query or mutation can be swapped for its hash (`packages/shared/scripts/persistedDocuments.js`). Don't build a document inside a function or inline in a call: vary it with variables and `@include`/`@skip`. `persistedDocuments.spec.ts` fails on any other shape, and the webapp build fails if a swapped document's text still reaches a client chunk. Documents with an `Upload` variable keep their text: a request carrying a file goes as multipart form data, which is never sent by hash. A file nested in an input type is invisible to the build, so add that type to `UPLOAD_TYPES` there; until then the client fetches the text before sending.
- Every GraphQL query is its own request. They run in parallel over HTTP/3, so the cost is dependent waves, not request count: don't add client-side batching, which holds fast queries behind the slowest one.
- Data the shell needs on every page load for a logged-in user (actions, streak, feed list) comes from one `SHELL_STATE_QUERY` (`graphql/shellState.ts`) that `ShellStateProvider` fans out into the per-hook cache keys, so add a root field there instead of a new standalone shell query and gate the hook on `useShellState().isSettled` so it only fetches on its own as the fallback. Never merge boot, the feed, or the post query with anything slower, and gate widget queries on the surface that renders them.
- Payment providers are per platform (`contexts/payment/index.tsx`): Paddle on web, StoreKit on iOS, a Chrome extension variant. Don't assume Paddle.
- Native iOS/Android wrappers run the webapp shell, so `isExtension`/`BootApp` can't tell them apart. Platform comes from `getDailyClientPlatform(version)` in `packages/shared/src/lib/func.ts`, never from an extension/webapp boolean.

## Feature flags (GrowthBook)

- Flags live in `packages/shared/src/lib/featureManagement.ts`. Never default an experiment flag to `true`: the default is the control value, and a truthy default ships the experiment to everyone on merge with no rollback short of a deploy.
- `useConditionalFeature` with `shouldEvaluate` so a flag is only evaluated when the component would render.
- Installed extension builds keep reading the old flag key, and use their compiled default once a flag is archived. Restart an experiment under a new key, and check those old defaults before archiving.
- When removing a flag, match the product request: delete the gated behavior or keep it permanently, and remove the discarded path's code and tests.

## Design system

- Semantic tokens (`text-primary`, `bg-surface-float`, `border-border-subtlest-tertiary`) and `typo-*` classes only; the `no-custom-color` ESLint rule blocks raw palette and hex colors, which also break theme switching.
- No raw `px` in arbitrary Tailwind values: the scale for multiples of 4, `rem` otherwise (`h-[1.125rem]`).
- `base.css` sets `* { flex-shrink: 0 }`, so a truncated label in a flex row needs `min-w-0 shrink truncate`, not `truncate` alone.
- Floating bars, docks and pills use `rounded-12` or `rounded-16` on the outer container; `rounded-full` is for true circles (avatars, dots, square icon buttons).
- `DropdownMenuContent` scrolls internally: cap its height with `scrollableClassName` (off-phone only), never `className`, or long lists get two scrollbars.
- One-off styles outside the token system go in `packages/shared/src/styles/custom.ts`.
- Full-screen media lightboxes need a dark overlay (`bg-overlay-primary-pepper`), not the Modal default `bg-overlay-quaternary-onion`. Close buttons over images use `ButtonVariant.Primary`; `Float` vanishes over photos.
- Dismissible banners/cards use the shared `CloseButton`, not a full-width text "Dismiss" button.
- Some pages have a sticky banner at the bottom of the viewport (the sponsor strip on the main feeds, for non-Plus users on tablet and up). Design bottom-pinned UI (floating bars, pills, toasts, sticky footers) with it in mind: lift clear of it with `var(--sponsor-strip-height,0rem)` (see `sponsorStripOffset.ts`) and check the layout with the strip showing.
- CSS Grid feed: an item's intrinsic content height stretches the whole row even under `max-h-*`. Wrap content in an `absolute inset-0 flex flex-col` child and give the Card `min-h-card` (see `ArticleGrid.tsx`). Such constraints go on the grid variant of shared cards only.

## Product conventions

- User-facing copy is American English, never British: `color`, `behavior`, `favorite`, `honor`, `center`, `catalog`, `gray`, `canceled`, `-ize`/`-ization` (`customize`, `organization`, `optimize`). This covers JSX text, labels, placeholders, `aria-label`s, toasts, error messages, emails, public docs, and CLI output. Fixed external names stay as they are (`aria-labelledby`, API enum values like `CANCELLED`).
- No invented stats or placeholder copy, Storybook included: use the product's real strings or remove the element.
- Shared sections render on several surfaces (header popover and standalone page, regular and Plus); apply changes to every instance.
- Activity list modals (reposts, upvotes, history) reuse feed card primitives (`FeedItemContainer`, `PostCardHeader`): compact rows, no dominating images.
- User-facing limits get helper copy, not `3/5` counters, unless product asks for progress UI.
- Client-side mirrors of backend validation limits should use named constants shared by the schema, UI, and tests; don't repeat numeric limits inline.
- Render what the query returns; backend access control decides visibility, not client heuristics like `source.public`.
- On search pages `MainFeedLayout` renders page `children` after the `<Feed>`; content above results goes through `searchChildren` in `layoutProps`.
- Tag labels render the backend `flags.title` or the raw value (`#react`), never client-derived casing; bare tag strings get titles from `tagTitlesQueryOptions`. A keyword's own page title (`<title>`, H1, JSON-LD) keeps the `formatKeyword` fallback for SEO.

## Interaction gotchas

- Infinite scroll: pass `fetchNextPage`, `canFetchMore` (from `hasNextPage`), and `isFetchingNextPage` as separate props; never derive `canFetchMore` from callback existence (see `InfiniteScrolling.tsx`).
- Portaled drawers/overlays must `stopPropagation` on the overlay click, otherwise `useOutsideClick` closes the parent modal (see `drawers/Drawer.tsx`).
- Next's scroll restoration is off, so the router scrolls to the top on every route change, back/forward included. `useScrollRestoration`, mounted once in `_app`, saves each history entry's position as you leave it and restores it on back/forward for every page; it must wait for the page to reach full height, or phones get stranded mid-feed. Never turn back into a full page load (`beforePopState` plus `location.href`): the reload drops the saved positions and the query cache, so readers land at the top.
- Remounted off-screen content must keep its height: a placeholder shorter than the real card or comment makes the saved scroll position unreachable.
- Markdown conversion: never run formatting regexes over already-generated HTML (image `src` URLs contain `_`).

## Package guides

`packages/{webapp,extension,playwright}/AGENTS.md`, `packages/shared/src/{components,hooks}/AGENTS.md`.
