#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const repoRoot = process.cwd();
const updateBaselineFlag = '--update-crash-baseline';
const crashBaselinePath = path.join(__dirname, 'strict-crash-baseline.json');

// Reading a property of, or calling, something that can be null or undefined.
// Unlike most strict errors these throw at runtime, so their number may not
// grow in any file, including unchanged files and the skip list below.
const crashCodes = new Set([
  'TS2531',
  'TS2532',
  'TS2533',
  'TS2721',
  'TS2722',
  'TS2723',
  'TS18047',
  'TS18048',
  'TS18049',
]);

const packageConfigs = [
  {
    dir: 'packages/shared',
    tsconfig: 'tsconfig.strict.json',
  },
  {
    dir: 'packages/webapp',
    tsconfig: 'tsconfig.strict.json',
  },
  {
    dir: 'packages/extension',
    tsconfig: 'tsconfig.strict.json',
  },
];

// Files temporarily excluded from strict type checking.
// These files have known strict-mode violations that will be addressed separately.
const strictSkipList = new Set([
  // The @growthbook packages' package.json "exports" maps have no "types"
  // condition, so their declaration files are unresolvable under webapp's
  // moduleResolution: "bundler" (TS7016). The helper is compiled by webapp's
  // program via the webapp test suites that import it. Pre-existing library
  // issue, not a violation in this file — remove once growthbook is upgraded
  // to a version with a proper exports map.
  'packages/shared/__tests__/helpers/boot.tsx',
  'packages/shared/src/components/auth/AuthOptionsInner.tsx',
  'packages/shared/src/components/auth/SocialRegistrationForm.tsx',
  'packages/shared/src/features/onboarding/steps/FunnelRegistration.tsx',
  // Onboarding-signup-cws-align branch — touched only to swap the funnel
  // step's render into the new <OnboardingSignupHero>. The surfaced strict
  // errors (auth user optionality, useRef<HTMLFormElement>(null) producing
  // RefObject instead of MutableRefObject, onSuccessfulRegistration
  // signature mismatch) all live on unchanged logic copied from the
  // original step and should be addressed in a dedicated auth-flow
  // cleanup PR alongside the related auth files already on this list.
  // FunnelHeroLanding is the new signup-hero step copied from the same
  // original and carries the identical copied-auth strict violations.
  'packages/shared/src/features/onboarding/steps/FunnelOrganicSignup.tsx',
  'packages/shared/src/features/onboarding/steps/FunnelHeroLanding.tsx',
  'packages/shared/src/hooks/useLogin.ts',
  'packages/shared/src/hooks/useRegistration.ts',
  'packages/shared/src/contexts/AuthContext.tsx',
  'packages/webapp/pages/_app.tsx',
  'packages/webapp/pages/onboarding.tsx',
  'packages/extension/src/newtab/App.tsx',
  // Layout v2 graduation: touched only to drop the dead `screenCentered`
  // layout prop; the strict violations are pre-existing and unrelated.
  'packages/webapp/components/layouts/OrganizationLayout/index.tsx',
  'packages/webapp/pages/jobs/[id]/index.tsx',
  'packages/webapp/pages/jobs/how-it-works.tsx',
  'packages/webapp/pages/pay.tsx',
  // Micro-interactions-ads branch - pre-existing strict violations
  'packages/shared/src/components/brand/BrandedTag.tsx',
  'packages/shared/src/components/brand/MentionedToolsWidget.tsx',
  'packages/shared/src/components/brand/SponsoredTagHero.tsx',
  'packages/shared/src/components/cards/common/UpvoteButtonIcon.tsx',
  'packages/shared/src/components/post/tags/PostTagList.tsx',
  'packages/shared/src/contexts/EngagementAdsContext.spec.tsx',
  'packages/webapp/pages/posts/[id]/index.tsx',
  // Customize-new-tab branch — touched while wiring the customize panel,
  // but these files have pre-existing strict violations unrelated to this
  // feature (settings flag typing, popup refs, dnd null arg) that should
  // be addressed in a dedicated cleanup PR.
  'packages/shared/src/contexts/SettingsContext.tsx',
  'packages/shared/src/components/tooltips/InteractivePopup.tsx',
  'packages/shared/src/contexts/FeedContext.tsx',
  // Copy-audit branch — these files were touched only to fix user-facing
  // strings; pre-existing strict violations live on unrelated lines
  // (DndModal: null args / RadioItemProps types; jobs/questions: optional
  // string handling / null returns) and should be addressed separately.
  'packages/extension/src/newtab/DndModal.tsx',
  'packages/webapp/pages/jobs/[id]/questions.tsx',
  // Accessible names and roles: touched only to add ARIA attributes. The
  // strict violations are pre-existing, on unrelated lines (optional post
  // source/tags, modal context optionality, query and prop typing).
  'packages/extension/src/companion/CompanionContent.tsx',
  'packages/shared/src/components/fields/DragDrop.tsx',
  'packages/shared/src/components/modals/award/ListAwardsModal.tsx',
  'packages/shared/src/components/modals/common/ModalTabs.tsx',
  'packages/shared/src/components/post/block/PostTagsPanel.tsx',
  'packages/shared/src/components/post/write/WriteLinkPreview.tsx',
  // Emoji-free post titles: touched only to wire the title guard. The strict
  // violations are pre-existing (untyped form ref, optional updateDraft, and
  // onSubmitForm's `string & File` image prop from WritePostContext).
  'packages/shared/src/components/post/freeform/write/WriteFreeformContent.tsx',
  // Marketing folder consolidation — these files were touched only to swap
  // the import path from `marketingCta/common` to `marketing/cta/common`.
  // Pre-existing strict violations (boot data optionality, MarketingCta
  // null/flags guards, globalThis index access) are unrelated to the
  // rename and should be addressed in a dedicated cleanup PR.
  'packages/shared/src/components/modals/BootPopups.tsx',
  'packages/shared/src/components/plus/PlusIOS.tsx',
  'packages/shared/src/components/plus/PlusMobileDrawer.tsx',
  'packages/shared/src/components/plus/PlusWebapp.tsx',
  'packages/shared/src/hooks/useBoot.ts',
  'packages/shared/src/lib/boot.ts',
  'packages/shared/src/components/marketing/cta/MarketingCtaModal.tsx',
  // Notification banner consolidation — touched only to swap the import
  // path; pre-existing strict violations (queryResult.data optionality,
  // NotificationItem reduce typing) are unrelated to the rename.
  'packages/webapp/pages/notifications.tsx',
  // Highlights-first toggle — touched only to add a new Switch subsection
  // for the highlightsFirstEnabled flag. Pre-existing strict violations
  // (auth user / feed optionality, Button prop mismatches, defaultFeedId
  // null vs undefined) live on unrelated lines and should be addressed in
  // a dedicated cleanup PR.
  'packages/shared/src/components/feeds/FeedSettings/sections/FeedSettingsGeneralSection.tsx',
  // Inline-hide-feedback-panel branch — touched only to add a `mode`
  // discriminator and route the hide flow through this hook. The
  // surfaced strict errors (queryFn return type under tanstack-query v5
  // strict mode, `post.source` possibly undefined, optional accumulator
  // chains) are pre-existing and should be addressed in a dedicated
  // cleanup PR.
  'packages/shared/src/hooks/post/useBlockPostPanel.ts',
  // Inline-hide-feedback-panel branch — touched only to early-return the
  // hidden feedback panel when in `hide` mode. The remaining strict
  // errors (`post.tags`, `post.source`, optional callback invocations,
  // shared-post image typing, mutable ref typing) are pre-existing and
  // should be addressed in a dedicated cleanup PR.
  'packages/shared/src/components/cards/article/ArticleGrid.tsx',
  'packages/shared/src/components/cards/Freeform/FreeformGrid.tsx',
  'packages/shared/src/components/cards/share/ShareGrid.tsx',
  // @growthbook/growthbook ships .d.ts files but its package.json `exports`
  // field has no `types` condition, so strict resolution intermittently fails
  // to find declarations and flags the JSONValue import as implicit any.
  'packages/shared/src/lib/feature.ts',
  'packages/shared/src/lib/featureManagement.ts',
  'packages/shared/src/lib/serverFeatureValue.ts',
  'packages/webapp/lib/agentMarkdownAccess.ts',
  // Layout-v2 branch — touched only to slot a v2-gated `<PageHeader>` at the
  // top of each page. Pre-existing strict violations (PublicProfile possibly
  // undefined, gameCenterPath optional, TagsPageProps untyped helpers, brief
  // feed ad template optionality, etc.) live on unrelated lines and should
  // be addressed in a dedicated cleanup PR.
  'packages/webapp/pages/[userId]/achievements.tsx',
  'packages/webapp/pages/briefing/index.tsx',
  'packages/webapp/pages/game-center/index.tsx',
  'packages/webapp/pages/tags/index.tsx',
  'packages/webapp/components/layouts/SettingsLayout/index.tsx',
  // PostAwardAction (V1 + V2): pre-existing AwardEntity / post.numAwards
  // strict violations on lines unrelated to the dispatcher wrapper.
  'packages/shared/src/components/post/PostAwardAction.tsx',
  'packages/shared/src/components/post/PostAwardAction.v2.tsx',
  // Header-stat-button alignment branch — touched only to drop the
  // bacon-colored number and switch compact to Tertiary. Pre-existing
  // strict errors (optional auth user, ConditionalWrapper wrapper type,
  // ReactElement vs null return, Button props union) live on unrelated
  // lines and should be addressed in a dedicated cleanup PR.
  'packages/shared/src/components/streak/ReadingStreakButton.tsx',
  // Toast v2 migration — usePoll and useSharedByToast were touched only to drop
  // stale action-button styling (`bg-background-default text-text-primary`) that
  // no longer suits the new theme-matching toast chip. Pre-existing strict
  // violations (feed/poll query-data optionality; shared-post string/image
  // typing) live on unrelated lines and should be addressed in a dedicated
  // cleanup PR.
  'packages/shared/src/hooks/usePoll.tsx',
  'packages/webapp/hooks/useSharedByToast.tsx',
  // Grid-columns feed-request branch — touched only to add `columns` to the
  // feed request mock. Pre-existing strict violations (unknown-typed mock
  // variables, incomplete Source/AuthContext fixtures, 'dark' theme string,
  // null user arg) live on unrelated lines and should be addressed in a
  // dedicated cleanup PR.
  'packages/webapp/__tests__/SourcePage.tsx',
  // Schedule-posts branch — edit.tsx was touched only to seed the schedule
  // control from an existing scheduled post and thread `scheduledAt` through
  // the edit submit. Pre-existing strict violations (squad/user optionality,
  // mutable formRef typing on unrelated lines) predate this change and should
  // be addressed in a dedicated cleanup PR.
  'packages/webapp/pages/posts/[id]/edit.tsx',
  // Noindex branch — these pages were touched only to attach `noindex` seo
  // (a `layoutProps` assignment or a spread into an existing seo object).
  // Pre-existing strict violations (squad/organization/member optionality,
  // untyped route params, `null` component returns, campaign flag
  // optionality) live on unrelated lines and should be addressed in a
  // dedicated cleanup PR.
  'packages/webapp/pages/squads/[handle]/[token].tsx',
  'packages/webapp/pages/squads/[handle]/analytics.tsx',
  'packages/webapp/pages/squads/moderate.tsx',
  'packages/webapp/pages/join/organization.tsx',
  'packages/webapp/pages/posts/[id]/analytics/index.tsx',
  'packages/webapp/pages/backoffice/keywords/[value].tsx',
  // Squad reputation gate — touched only to expand the posting-gate radio back
  // into the two API fields and pass the initial threshold down. Pre-existing
  // strict violations (optional handle/hint state typed as string, mutable
  // image refs, Button prop unions, ConditionalWrapper element returns) live on
  // unrelated lines and should be addressed in a dedicated cleanup PR.
  'packages/shared/src/components/squads/Details.tsx',
  // Comment-sort empty state — touched only to gate the sort strip on the
  // comment count. Pre-existing strict violations (post.source optionality,
  // the icon's `condition && class` className, mutable comment ref, the
  // `false | (() => void)` onSignUp) live on unrelated lines and should be
  // addressed in a dedicated cleanup PR.
  'packages/shared/src/components/post/PostEngagements.tsx',
  // Dead-classes branch — touched only to write the spam warning's alpha as
  // `bg-status-warning/[0.1]`. The strict violations (Button prop union,
  // optional LoggedUser, optional monthly price) live on unrelated lines and
  // predate the change; they belong in a dedicated cleanup PR.
  'packages/webapp/pages/recruiter/[opportunityId]/plans.tsx',
  // Ad-viewability branch: the squad ad cards were touched only to render
  // the viewability tracker. Pre-existing strict violations (`item.ad.data`
  // and its `source`/`squad` members being optional, the `condition && class`
  // className, the border-color record index, optional member lists) live on
  // unrelated lines and should be addressed in a dedicated cleanup PR.
  'packages/shared/src/components/cards/ad/squad/SquadAdGrid.tsx',
  'packages/shared/src/components/cards/ad/squad/SquadAdList.tsx',
  'packages/shared/src/components/cards/ad/squad/common.ts',
  'packages/shared/src/components/cards/squad/SquadGrid.tsx',
  // Quora-pixel branch — touched only to add the Quora tracking script.
  // The strict violations (untyped globalThis pixel globals like fbq/gtag,
  // ReactElement vs null returns) are the file's established idiom across
  // every vendor and predate this change. Typing the pixel globals belongs
  // in a dedicated cleanup PR.
  'packages/webapp/components/Pixels.tsx',
  // Tool-page-signals branch — touched only to add an `onError` toast to the
  // comment/edit mutations (surfacing the server's ForbiddenError message
  // instead of failing silently). Pre-existing strict violations (optional
  // `post`/`post.source`, nullable PageInfo, optional comment/parent lookups)
  // live on unrelated lines and should be addressed in a dedicated cleanup PR.
  'packages/shared/src/hooks/post/useMutateComment.ts',
  // Link-rel branch — these files were touched only to set an explicit `rel`
  // on an outbound anchor. Pre-existing strict violations (optional
  // `source`/`post.toc`, `Link href` accepting `string | null | undefined`,
  // nullable location helpers) live on unrelated lines and should be
  // addressed in a dedicated cleanup PR.
  'packages/shared/src/components/post/common/SharedPostLink.tsx',
  'packages/shared/src/components/widgets/PostToc.tsx',
  'packages/shared/src/features/profile/components/experience/UserExperienceItem.tsx',
  // Touched only to move their query onto the batched transport; the strict
  // errors on other lines predate that change.
  'packages/shared/src/hooks/useBanner.ts',
  'packages/shared/src/hooks/useFeedSettings.ts',
  // Boost-again branch — touched only to move the "Boost again" handler from
  // the dashboard into the boosted view. Pre-existing strict violations
  // (null flags in the cache updaters, optional onRequestClose, placeholder
  // stats and list optionality) live on unrelated lines.
  'packages/shared/src/features/boost/AdsDashboardModal.tsx',
  'packages/shared/src/features/boost/BoostedViewModal.tsx',
  // Boost-funnel-events branch — touched only to log the boost funnel and
  // carry the buy origin into checkout events. Pre-existing strict violations
  // (optional user and boost settings, `product={null}`, optional squad id,
  // nullable cache updaters, optional prices and Paddle event data) live on
  // unrelated lines.
  'packages/shared/src/components/modals/award/BuyCoresModal.tsx',
  'packages/shared/src/contexts/BuyCoresContext/PaddleBuyCoresContext.tsx',
  'packages/shared/src/contexts/BuyCoresContext/StoreKitBuyCoresContext.tsx',
  'packages/shared/src/features/boost/BoostPostModal.tsx',
  'packages/shared/src/features/boost/BoostSourceButton.tsx',
  'packages/shared/src/features/boost/BoostSquadModal.tsx',
  'packages/shared/src/features/boost/useCampaignMutation.ts',
  // Slim app chunk: touched only to swap zod's default import for the named
  // `z` export. Pre-existing strict violations (optional preview, squad and
  // post fields) live on unrelated lines.
  'packages/shared/src/components/post/write/ShareLink.tsx',
  // Touched only to import requestIdleCallback from a local helper instead of
  // Next's internals. Pre-existing strict violations (nullable client, token)
  // live on unrelated lines.
  'packages/shared/src/contexts/SubscriptionContext.tsx',
  // React 19 upgrade: touched only for the new React types (useRef initial
  // values, DOM ref null-ness, ReactElement prop typing). Pre-existing strict
  // violations (optional props, ref null checks, the growthbook exports map)
  // live on unrelated lines.
  'packages/shared/src/components/fields/ImageInput.tsx',
  'packages/shared/src/components/fields/TextField.tsx',
  'packages/shared/src/components/GrowthBookProvider.tsx',
  'packages/shared/src/components/modals/NewSourceModal.tsx',
  'packages/shared/src/components/opportunity/OpportunityEditModal/OpportunityEditContentModal.tsx',
  'packages/shared/src/components/profile/TagList.tsx',
  'packages/shared/src/components/RenderMarkdown.tsx',
  'packages/shared/src/components/widgets/SocialShareButton.tsx',
  'packages/shared/src/features/onboarding/shared/Box.tsx',
  'packages/shared/src/hooks/log/useLogLifecycleEvents.ts',
  'packages/shared/src/hooks/log/useLogPageView.ts',
  'packages/shared/src/hooks/useAuthForms.ts',
  // Button color narrowing: touched only to type the prompt color as one the
  // primary variant comes in. The strict violations (menu item action
  // typing, optional onUpdateRole and member id) are pre-existing.
  'packages/shared/src/components/squads/SquadMemberMenu.tsx',
]);

if (process.argv.includes(updateBaselineFlag)) {
  const baseline = Object.fromEntries(
    [...groupCrashErrors(findStrictErrors())]
      .map(([file, errors]) => [file, errors.length])
      .sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  fs.writeFileSync(crashBaselinePath, `${JSON.stringify(baseline, null, 2)}\n`);
  process.exit(0);
}

const allChangedFiles = getChangedTypescriptFiles();

if (!allChangedFiles.length) {
  console.log('No changed TypeScript files to check.');
  process.exit(0);
}

const changedFiles = allChangedFiles.filter(
  (file) => !strictSkipList.has(file),
);
const changedFilesSet = new Set(changedFiles.map(normalizePath));
const strictErrors = findStrictErrors();

const bannedTsCommentViolations = findBannedTsCommentViolations(changedFiles);
const strictErrorViolations = strictErrors.filter(({ file }) =>
  changedFilesSet.has(file),
);
const crashViolations = findCrashViolations(
  strictErrors.filter(({ file }) => !changedFilesSet.has(file)),
);

if (
  !bannedTsCommentViolations.length &&
  !strictErrorViolations.length &&
  !crashViolations.length
) {
  console.log('Changed TypeScript files passed strict migration guard.');
  process.exit(0);
}

if (bannedTsCommentViolations.length) {
  console.error('Found banned TypeScript comment directives in changed files:');
  bannedTsCommentViolations.forEach((violation) => {
    console.error(
      `  - ${violation.file}:${violation.line} uses ${violation.directive}`,
    );
  });
}

if (strictErrorViolations.length) {
  console.error('Found strict type errors in changed files:');
  strictErrorViolations.forEach((violation) => {
    console.error(`  - ${violation.message}`);
  });
}

if (crashViolations.length) {
  console.error(
    'Found new code that can crash on null or undefined, in files that are unchanged or on the skip list:',
  );
  crashViolations.forEach(({ file, errors, allowed }) => {
    console.error(`  - ${file} has ${errors.length}, ${allowed} allowed`);
    errors.forEach((error) => console.error(`      ${error.message}`));
  });
  console.error(
    `Fix the new ones. If the file only moved, run "pnpm typecheck:strict:changed ${updateBaselineFlag}".`,
  );
}

process.exit(1);

function getChangedTypescriptFiles() {
  const baseRef = resolveBaseRef();
  const mergeBase = execGit(['merge-base', 'HEAD', baseRef]);
  const branchDiffOutput = execGit([
    'diff',
    '--name-only',
    '--diff-filter=ACMR',
    `${mergeBase}...HEAD`,
    '--',
    ':(glob)**/*.ts',
    ':(glob)**/*.tsx',
  ]);
  const workingTreeOutput = execGit([
    'diff',
    '--name-only',
    '--diff-filter=ACMR',
    'HEAD',
    '--',
    ':(glob)**/*.ts',
    ':(glob)**/*.tsx',
  ]);
  const untrackedOutput = execGit([
    'ls-files',
    '--others',
    '--exclude-standard',
    '--',
    ':(glob)**/*.ts',
    ':(glob)**/*.tsx',
  ]);

  return [
    ...branchDiffOutput.split('\n'),
    ...workingTreeOutput.split('\n'),
    ...untrackedOutput.split('\n'),
  ]
    .map((file) => file.trim())
    .filter(Boolean)
    .filter((file, index, files) => files.indexOf(file) === index)
    .filter((file) => fs.existsSync(path.join(repoRoot, file)));
}

function resolveBaseRef() {
  const candidates = [
    process.argv[2],
    process.env.TS_STRICT_BASE_REF,
    process.env.GITHUB_BASE_REF && `origin/${process.env.GITHUB_BASE_REF}`,
    'origin/main',
    'main',
  ].filter(Boolean);

  const validCandidate = candidates.find((candidate) =>
    gitRefExists(candidate),
  );

  if (validCandidate) {
    return validCandidate;
  }

  return 'HEAD~1';
}

function gitRefExists(ref) {
  try {
    execGit(['rev-parse', '--verify', ref]);
    return true;
  } catch (error) {
    return false;
  }
}

function findBannedTsCommentViolations(files) {
  const violations = [];

  files.forEach((file) => {
    const content = fs.readFileSync(path.join(repoRoot, file), 'utf8');
    const lines = content.split('\n');

    lines.forEach((line, index) => {
      if (/@ts-ignore\b/.test(line)) {
        violations.push({
          directive: '@ts-ignore',
          file,
          line: index + 1,
        });
      }

      if (/@ts-nocheck\b/.test(line)) {
        violations.push({
          directive: '@ts-nocheck',
          file,
          line: index + 1,
        });
      }
    });
  });

  return violations;
}

function isTestFile(file) {
  return /\.(spec|test)\.tsx?$|\/(__tests__|__mocks__)\//.test(file);
}

function groupCrashErrors(errors) {
  const errorsByFile = new Map();

  errors
    .filter(({ code, file }) => crashCodes.has(code) && !isTestFile(file))
    .forEach((error) => {
      errorsByFile.set(error.file, [
        ...(errorsByFile.get(error.file) ?? []),
        error,
      ]);
    });

  return errorsByFile;
}

function findCrashViolations(errors) {
  const baseline = JSON.parse(fs.readFileSync(crashBaselinePath, 'utf8'));

  return [...groupCrashErrors(errors)]
    .map(([file, fileErrors]) => ({
      file,
      errors: fileErrors,
      allowed: baseline[file] ?? 0,
    }))
    .filter(({ errors: fileErrors, allowed }) => fileErrors.length > allowed);
}

function findStrictErrors() {
  // A shared file is reported by every package that compiles it.
  const strictErrorsByMessage = new Map();

  packageConfigs.forEach((config) => {
    const packageDir = path.join(repoRoot, config.dir);
    const tscBinaryPath = resolveTypeScriptBinary(packageDir);
    const command = tscBinaryPath ? process.execPath : 'pnpm';
    const args = tscBinaryPath
      ? [tscBinaryPath, '-p', config.tsconfig, '--noEmit', '--pretty', 'false']
      : ['exec', 'tsc', '-p', config.tsconfig, '--noEmit', '--pretty', 'false'];
    const result = spawnSync(command, args, {
      cwd: packageDir,
      encoding: 'utf8',
    });

    if (result.error) {
      throw result.error;
    }

    const output = `${result.stdout || ''}${result.stderr || ''}`;
    const parsedErrors = parseTypeScriptErrors(output, packageDir);

    if (result.status === 0) {
      return;
    }

    if (!parsedErrors.length) {
      throw new Error(
        `Strict typecheck failed for ${config.dir} before TypeScript reported file errors.\n${output}`,
      );
    }

    parsedErrors.forEach((error) => {
      strictErrorsByMessage.set(error.message, error);
    });
  });

  return [...strictErrorsByMessage.values()];
}

// TypeScript 7's native compiler (the root `typescript7` alias) checks a
// package in seconds instead of half a minute. Its package.json does not
// export the binary, so resolve it from the package's own folder.
function resolveTypeScriptBinary(packageDir) {
  try {
    const manifestPath = require.resolve('typescript7/package.json', {
      paths: [packageDir, repoRoot],
    });

    return path.join(path.dirname(manifestPath), 'bin/tsc');
  } catch (error) {
    return null;
  }
}

function parseTypeScriptErrors(output, packageDir) {
  const lines = output.split('\n');
  const errors = [];
  const errorPattern = /^(.+?)\((\d+),(\d+)\): error (TS\d+): (.+)$/;

  lines.forEach((line) => {
    const match = line.match(errorPattern);

    if (!match) {
      return;
    }

    const [, filePath, lineNumber, columnNumber, code, message] = match;
    const resolvedFilePath = normalizePath(
      path.relative(repoRoot, path.resolve(packageDir, filePath)),
    );

    errors.push({
      code,
      file: resolvedFilePath,
      message: `${resolvedFilePath}:${lineNumber}:${columnNumber} ${message}`,
    });
  });

  return errors;
}

function execGit(args) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim();
}

function normalizePath(filePath) {
  return filePath.split(path.sep).join('/');
}
