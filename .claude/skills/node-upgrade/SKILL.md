---
name: node-upgrade
description: Checklist for upgrading the Node.js version in apps. Use when bumping Node, .nvmrc, volta, or @types/node.
---

# Node.js Version Upgrade Checklist

Update `.nvmrc`, `Dockerfile`, `.github/workflows/e2e-tests.yml`, `.circleci/config.yml` (the `node` executor image), `packages/playwright/package.json` engines, the `volta` field in the root `package.json`, and `README.md`. Then `pnpm install` and commit the lockfile.
