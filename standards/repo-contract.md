# Repo contract

What every repo contains, and what every repo's commands are called. If these are the same everywhere, a person or an agent can walk into any repo and work.

## Required files

| File | Purpose | Kit source |
| --- | --- | --- |
| `README.md` | What it is, how to run it, scripts, environment variables, deployment | Write it. Sections below |
| `CLAUDE.md` | The rulebook for agents and people | [`kit/common/CLAUDE.template.md`](../kit/common/CLAUDE.template.md) |
| `AGENTS.md`, `.github/copilot-instructions.md` | One-line pointers to `CLAUDE.md` | [`kit/common/AGENTS.template.md`](../kit/common/AGENTS.template.md) |
| `.nvmrc` | The Node version: `24` | [`kit/common/.nvmrc`](../kit/common/.nvmrc) |
| `.npmrc` | The registry line for `@q-labs`. Never a token | [`kit/common/.npmrc`](../kit/common/.npmrc) |
| `.env.example` | Every variable the app reads, with comments. `.env` itself is git-ignored | [`kit/common/.env.example`](../kit/common/.env.example) |
| `.gitignore` | | [`kit/common/.gitignore`](../kit/common/.gitignore) |
| `package.json` | Scripts named as below, `engines.node`, `lint-staged` | [`kit/common/package.scripts.json`](../kit/common/package.scripts.json) |
| `eslint.config.js` | Flat config | [`kit/common/eslint.config.js`](../kit/common/eslint.config.js) |
| `.prettierrc.json` | The formatter's settings. Node repos (D4) | [`kit/common/.prettierrc.json`](../kit/common/.prettierrc.json) |
| `vitest.config.ts` | Tests and the 100% thresholds | [`kit/common/vitest.config.ts`](../kit/common/vitest.config.ts) |
| `.husky/pre-commit`, `.husky/pre-push` | Local gates | [`kit/common/.husky/`](../kit/common/.husky/pre-push) |
| `e2e/quality.spec.ts` | The automated part of the [Front-end checklist](frontend-checklist.md). Anything with pages (D16) | [`kit/e2e/quality.spec.ts`](../kit/e2e/quality.spec.ts) |
| `public/_headers` | Security headers. Anything deployed to Netlify (D17) | [`kit/netlify/_headers`](../kit/netlify/_headers) |
| `.github/workflows/ci.yml` | CI | [`kit/workflows/ci.yml`](../kit/workflows/ci.yml) |
| `.github/workflows/deploy-preview.yml`, `release.yml` | Anything that deploys | [`kit/workflows/`](../kit/workflows/release.yml) |
| `.github/pull_request_template.md` | | [`kit/common/.github/pull_request_template.md`](../kit/common/.github/pull_request_template.md) |
| `.github/ISSUE_TEMPLATE/` | Feature, Bug, Task forms | [`kit/common/.github/ISSUE_TEMPLATE/`](../kit/common/.github/ISSUE_TEMPLATE/feature.yml) |
| `.github/dependabot.yml` | Weekly grouped updates (D11) | [`kit/common/.github/dependabot.yml`](../kit/common/.github/dependabot.yml) |
| `.claude/skills/verify/SKILL.md` | How to prove a change works in the running app | [`kit/common/claude-skill-verify/SKILL.template.md`](../kit/common/claude-skill-verify/SKILL.template.md) |
| `docs/architecture.md` | The system as built: what runs where, the data model, the pipeline, the gaps. Needed once the README can't hold it. Sections: [Architecture](architecture.md#the-as-built-page) (D22) | [`kit/common/docs/architecture.template.md`](../kit/common/docs/architecture.template.md) |
| `docs/architecture/<issue>-<slug>.md` | The target for one epic that changes data, server code, hosting, a service or a dependency (D22) | [`kit/common/docs/architecture-target.template.md`](../kit/common/docs/architecture-target.template.md) |
| `docs/decisions/<NNNN>-<slug>.md` | One record per architecture decision (D23) | [`kit/common/docs/decision.template.md`](../kit/common/docs/decision.template.md) |

Shell-only and Python-only repos keep the non-Node rows. See [CLI and scripts](../blueprints/cli-and-scripts.md).

## Script names

The same command does the same thing in every repo. CI, hooks and agents rely on these names.

| Script | Does | Notes |
| --- | --- | --- |
| `npm run dev` | Start the dev server | |
| `npm run build` | Production build | |
| `npm run preview` | Serve the production build locally | |
| `npm run lint` | ESLint, zero warnings allowed | |
| `npm run typecheck` | `tsc --noEmit`, or `astro check` | Vitest does not typecheck |
| `npm test` | Unit tests, once, no coverage | Fast loop |
| `npm run test:watch` | Unit tests in watch mode | |
| `npm run test:coverage` | Unit tests **with the 100% floor enforced** | The gate. Hooks and CI call this one |
| `npm run test:e2e` | Playwright, against the built output | Anything with pages |
| `npm run db:migrate` | Apply pending migrations | Repos with a database |
| `npm run db:generate` | Generate a migration from the schema | Drizzle repos |
| `npm run storybook` | Component explorer | Libraries, web apps, full-stack apps |
| `npm run build-storybook` | Build the explorer. CI runs it | Libraries, web apps, full-stack apps |

A repo may add scripts. It may not give one of these names a different meaning.

## README sections

In this order, so the same thing is always in the same place.

1. One paragraph: what it is and who it is for.
2. **Tech stack**: a table. Link the blueprint it follows.
3. **Getting started**: prerequisites, install, environment variables, run.
4. **Scripts**: the table above, trimmed to what exists.
5. **Project structure**: a tree with one line per folder.
6. **Testing**.
7. **Deployment**: the pipeline, the secrets and variables it needs, one-time setup.
8. **Cloud sessions**: only what is specific to this repo. See [Agents](agents.md#cloud-sessions).
9. **Contributing**: one line pointing at `CLAUDE.md`.

Docs parity is a rule: a PR that changes behaviour, structure, setup or conventions updates the README (and `docs/architecture.md`) in the same PR.

## Where a repo lives

Decided by the owner ([D32, D33](../decisions.md)). Create a repo in its home from the start, and move it when its kind changes.

| Kind of repo | Home | Why |
| --- | --- | --- |
| A product: anything Cloud 12Nine builds and runs, its own site included | The `Q-Labs` organization, which is Cloud 12Nine's | One owner for the business's code. An organization can share one secret with many repos; a personal account cannot ([CI/CD](ci-cd.md#secrets-and-variables)) |
| A package the products install, such as Cobalt | `Q-Labs`, even when public | Its npm scope is the organization's name (`@q-labs/...`). Moving it would change every import. Cobalt is also a product in its own right |
| A [tool](../blueprints/tool.md): software the owner builds for their own use, such as `job-search-finder`. Proposed ([D35](../decisions.md#needs-a-yes-or-no)) | The personal account (`qiheme`) | Nobody else uses it and it is not sold. D32 already keeps `job-search-finder` there |
| An experiment, an archive, or open source that is not a product dependency | The personal account (`qiheme`) | It does not deploy for the business, so it needs no shared values. This handbook lives there |

A product that is retired is archived where it lived, in `Q-Labs`.

The organization keeps the login `Q-Labs`; its profile carries the Cloud 12Nine name (D33). A rename would move Cobalt's package scope, and GitHub Pages addresses do not follow a rename.

Moving a repo between the two is a GitHub transfer, done by the owner. GitHub redirects the old repo URL, but update Netlify's and every clone's remote anyway.

## Repository settings

| Setting | Value | Status |
| --- | --- | --- |
| Default branch | `main` | Adopted. Decided by the owner for every repo (D9) |
| Branch protection on `main` | Require the CI check. No direct pushes | Decided by the owner (D12) |
| Merge method | Squash merge. The PR title becomes the commit, so it follows conventional commits | Adopted in practice |
| Issue types | Feature, Bug, Task enabled | Adopted |
| Actions secrets and variables | Named and leveled as [Secrets and variables](secrets.md) says. `COBALT_PACKAGES_TOKEN` is the token for installing Cobalt | Name: Adopted. Organization level: decided by the owner ([D30](../decisions.md)) |
| Environment `production` | Holds deploy secrets. Add required reviewers to gate production behind a click (a private repo needs GitHub Enterprise for this) | Adopted |
| Netlify Git integration | Off. Builds are stopped in the Netlify project | Adopted |

## Folder names

| Folder | Holds |
| --- | --- |
| `src/` | Application source |
| `src/lib/` | Pure logic. No framework, no network, dependencies passed in as arguments |
| `src/components/` | UI, by atomic level |
| `e2e/` | Playwright specs (`tests/e2e/` in Astro sites) |
| `supabase/migrations/`, `supabase/functions/` | Database changes and Edge Functions |
| `scripts/` | Node tools that ship with the repo. `scripts/<tool>/bin/` is the only impure part |
| `docs/` | Architecture and decisions. See [Architecture](architecture.md) |
| `.github/`, `.husky/`, `.claude/` | Automation |
