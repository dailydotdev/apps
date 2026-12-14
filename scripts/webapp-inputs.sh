#!/bin/sh
# Git pathspecs for everything the webapp build reads: everything except what
# it never does. The extension's package.json stays in: next.config.ts takes
# the version from it. Sourced by the Vercel ignore step and by the CI checks
# that only matter when the webapp changes (.github/workflows/page-weight.yml
# mirrors it in its paths filter).
# shellcheck disable=SC2034
WEBAPP_INPUTS=". :!packages/storybook :!packages/playwright :!packages/eslint-rules :!packages/extension/src :!packages/extension/__tests__ :!.circleci :!.github :!.claude :!.cursor :!.vscode :!docs :!plans :!oxlint-plugins :!.oxlintrc.json :!.oxfmtrc.json :!vercel.json :!*.md :!*.stories.tsx :!*.mdx"
