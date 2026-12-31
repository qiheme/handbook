# Adoption

Where each existing repo stands against the standard, and the order to close the gaps in.

Surveyed on 2026-11-21 from each repo's default branch. This page holds stack-level facts only.

To check one repo now, run the conformance script in it (`/handbook-audit`, or see [How an agent meets the handbook](standards/agents.md#how-an-agent-meets-the-handbook)). The script was run against every repo below on 2026-11-22 and this page agrees with it.

Status: 🟢 meets the standard · 🟡 partly, or a small fix · 🔴 does not · — not applicable.

## At a glance

| Repo | Visibility | Blueprint | Overall | Biggest gap |
| --- | --- | --- | --- | --- |
| `wish-list` | private | [Full-stack app](blueprints/full-stack-app.md) | 🟡 | No deploy pipeline yet |
| `easy-finances` | private | [Web app](blueprints/web-app.md) + [Functions](blueprints/functions.md) + [CLI](blueprints/cli-and-scripts.md) | 🟡 | JavaScript, no Cobalt |
| `Travel-OS` | public | [Web app](blueprints/web-app.md) | 🟡 | Hosted on Vercel, with server code in Vercel Functions |
| `cloud129-site` | private | [Static site](blueprints/static-site.md) | 🟡 | No coverage gate, no linter, no hooks |
| `cobalt` | public | [Library](blueprints/library.md) | 🟡 | No linter, no hooks |
| `portfolio` | public | [Static site](blueprints/static-site.md) | 🟡 | Stays on Vercel, a recorded deviation pending [#31](https://github.com/qiheme/handbook/issues/31), so no release tags |
| `setup-scripts` | private | [CLI and scripts](blueprints/cli-and-scripts.md) (shell) | 🟡 | No `CLAUDE.md`, issue forms or PR template |
| `stock-cerebro-client` | public | none (2022 Create React App) | 🔴 | Being retired: its features move into `easy-finances`, then it is archived (D13) |
| `handbook` | public | Docs (this handbook) | 🟢 | None recorded; its accepted deviations are in [`CLAUDE.md`](CLAUDE.md#deviations-from-its-own-standard) |

## Detail

| Standard | wish-list | easy-finances | Travel-OS | cloud129-site | cobalt | portfolio |
| --- | --- | --- | --- | --- | --- | --- |
| TypeScript strict | 🟢 | 🔴 JavaScript | 🟢 | 🟡 TypeScript, on Astro's `base` preset, which is not strict | 🟢 | 🟢 |
| Node 24, `.nvmrc` = `24` | 🟡 `22` | 🟡 `24.14.1` exact | 🟢 | 🔴 no `.nvmrc`; CI says 22 | 🟡 `22.22.2` exact | 🟢 |
| CI reads `.nvmrc` | 🟢 | 🔴 hard-coded | 🔴 hard-coded | 🔴 hard-coded | 🟢 | 🟢 |
| Framework on baseline | 🟢 React 19, Vite 8 | 🟡 React 18, Vite 5 | 🟡 React 18, Vite 5 | 🟡 Astro 5 | 🟡 Vite 6, Storybook 8 | 🟢 Astro 7 |
| Cobalt | 🟡 0.2 | 🔴 not used | 🟢 0.3 | 🟡 0.2, tokens only | — | 🟢 0.4 |
| Tailwind on Cobalt tokens | 🟢 | 🟡 Tailwind, no tokens | 🟡 plain CSS on tokens | 🟡 plain CSS on tokens | — | 🟡 plain CSS on tokens |
| Vitest, 100% gate | 🟢 v5 | 🟢 v4 | 🟢 v2 | 🔴 v3, no coverage gate | 🟢 v3 | 🟢 v5 |
| Script names (`test` vs `test:coverage`) | 🟢 | 🟢 | 🟡 `test` runs coverage; no `typecheck` | 🟡 `check`, no `lint` | 🟡 `test` is watch mode; no `lint` | 🟢 |
| Playwright | — not yet | 🔴 none | 🟢 with visual snapshots | 🟢 desktop + mobile | — Storybook | 🟢 desktop + mobile + WebKit |
| ESLint flat, zero warnings | 🟢 | 🔴 ESLint 8, legacy config | 🟢 | 🔴 none | 🔴 none | 🟢 |
| Hooks: lint on commit, gates on push | 🟢 | 🟡 push runs tests without coverage | 🟡 push only; no lint-staged | 🔴 none | 🔴 none | 🟢 |
| CI | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 |
| CI secret is `COBALT_PACKAGES_TOKEN` (`Travel-OS` re-checked on 2026-12-05) | 🟢 | — | 🟢 | 🟢 | — | 🟢 |
| [Secret and variable names](standards/secrets.md) (D30. Checked on 2026-12-05 with the `config-names` rule; the rest not checked) | not checked | 🟡 site ID is a secret; the migration URL and its certificate have old names | 🟡 site ID is a secret | 🟡 site ID is a secret | 🟢 | 🟢 |
| `.npmrc` holds only the registry line | 🟢 | — | 🟢 | 🟡 also an auth line (an env-var reference, no secret) | 🟢 | 🟢 |
| Netlify, built on Actions | 🔴 not deployed | 🟢 reference | 🔴 Vercel | 🟢 reference | — Pages | 🟡 Vercel Hobby, a recorded deviation ([#31](https://github.com/qiheme/handbook/issues/31)) |
| PR preview | 🔴 | 🟢 | 🟡 not in the repo; left to Vercel | 🟢 | — | 🟡 not in the repo; left to Vercel |
| Release: tag on merge | 🔴 none yet | 🟢 | 🔴 none | 🟢 | 🟢 Changesets | 🔴 none; Vercel deploys `main` |
| Every merge tagged; deploy only from the tag (D21. Checked on 2026-12-28 from each workflow) | — not deployed | 🟡 PR open ([#149](https://github.com/Q-Labs/easy-finances/pull/149)) | 🟢 | 🟡 PR open ([#88](https://github.com/Q-Labs/cloud129-site/pull/88)) | — | 🟡 PR open ([#78](https://github.com/qiheme/portfolio/pull/78)), from Vercel |
| Migrations in CI and on release | 🟡 CI only | 🟢 both | 🔴 applied by hand | — | — | — |
| [Front-End Checklist](standards/frontend-checklist.md): audited, `quality.spec.ts` in CI | 🔴 not audited | 🔴 not audited | 🔴 not audited | 🔴 not audited | 🔴 not audited | 🟢 audited in [portfolio#32](https://github.com/qiheme/portfolio/pull/32); `quality.spec.ts` in CI |
| Storybook builds in CI, a story per component (D26. `Travel-OS` checked on 2026-11-27) | not checked | not checked | 🔴 no Storybook, no story file | — static site | 🟡 Storybook 8 | — static site |
| JSDoc on every export, `eslint-plugin-jsdoc` in the lint (D27. `Travel-OS` checked on 2026-11-27, `cobalt` on 2026-12-27) | not checked | not checked | 🔴 plugin not in the lint | not checked | 🔴 5 of 138 exports ([#75](https://github.com/Q-Labs/cobalt/issues/75)) | 🟢 |
| `CLAUDE.md` | 🟢 | 🟢 | 🟢 | 🔴 | 🟢 | 🟢 |
| [Architecture](standards/architecture.md) documents (D22. Checked on 2026-11-27 for the two repos marked; the rest not checked) | not checked | not checked | 🟢 | not checked | 🔴 no `docs/` folder | not checked |
| [Logging](standards/logging.md): one logger module, no `console` call outside it (D29. Checked on 2026-12-02 for the two repos marked; the rest not checked) | not checked | not checked | 🔴 tagged `console` lines in five places; no logger module | not checked | 🟢 logs nothing | 🟢 logs nothing |
| Prettier, the kit's settings (D4. From the 2026-11-21 survey: no active repo had a formatter) | 🔴 none | 🔴 none | 🔴 none | 🔴 none | 🔴 none | 🟢 |
| Dependabot, weekly and grouped (D11. Checked on 2026-12-31) | 🟢 | 🔴 none | 🔴 none | 🟢 | 🔴 none | 🟢 |
| [GitHub settings](standards/github-settings.md) (D42. Read on 2026-12-31, only what an agent can read) | 🟡 | 🟡 | 🟡 ruleset on `main` in place | 🟡 | 🟡 older branch protection | 🟡 older branch protection |
| Public build values are GitHub Actions variables, for production too (D7) | not checked | 🔴 production values in Netlify | not checked | not checked | — | — |
| End-to-end in WebKit as well as Chromium (O7. Public sites only) | — app | — app | — app | not checked | — | 🟢 |
| Performance: bundle-size check in CI, Lighthouse CI on previews (O8) | 🔴 | 🔴 | 🔴 | 🔴 | — | 🔴 |
| [Modern web platform](standards/web-platform.md): browser-support and Modern Web Guidance line in `CLAUDE.md`, no copy of the skill (D37, D38. Checked on 2026-12-26. The page's rules for existing code were checked in `cobalt` only) | 🟡 PR open | 🟡 PR open | 🟡 PR open | 🟡 PR open | 🟡 PR open; [#59](https://github.com/Q-Labs/cobalt/issues/59) and [#60](https://github.com/Q-Labs/cobalt/issues/60) track the rules it does not meet | 🟡 PR open |
| [PR size limit](standards/workflow.md#keep-it-reviewable) in `CLAUDE.md`, the PR template and CI (D40. New rule; no repo checked yet) | not checked | not checked | not checked | not checked | not checked | not checked |
| [Breaking changes](blueprints/library.md#breaking-changes) rule in `CLAUDE.md`, and a beta note in the README before 1.0.0 (D41. Libraries only) | — | — | — | — | 🟢 | — |
| Agent pointer files, not copies | 🟡 none | 🔴 a copy | 🔴 a copy | 🔴 none | 🔴 a copy | 🟢 |
| `verify` skill | 🟢 | 🔴 | 🔴 | 🔴 | 🔴 | 🟢 |
| Issue forms + PR template | 🟢 | 🟡 forms only | 🔴 | 🔴 | 🟡 PR template only | 🟢 |
| Default branch `main` | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 | 🟢 |
| Conventional commits with scope | 🟢 | 🟡 not required | 🟡 older `type(#N):` form | 🟡 not required | 🟢 | 🟢 |

The `portfolio` column was re-checked on 2026-12-06 against its default branch after it adopted the standard ([portfolio#69](https://github.com/qiheme/portfolio/pull/69)): with the conformance script, which meets every rule apart from three accepted deviations, and by reading the repo. Its architecture documents were not checked.

`dragonlily-splash` is not in the table yet. On 2026-12-28 Netlify still published its `main` without a tag; [dragonlily-splash#78](https://github.com/qiheme/dragonlily-splash/pull/78) moves it to tagged deploys.

Two repos are not in the table yet and were checked for this one rule on 2026-12-05: `dragonlily-splash` (🟢 in its workflows; its one build flag, set outside GitHub, uses the `_ENABLED` style instead of `PUBLIC_FLAG_`) and `job-search-finder` (🟡 a switch named `SCAN_ENABLED`, and two non-flag secrets that start with `FLAG_`).

`setup-scripts` meets the shell blueprint: `shellcheck`, `bats`, one `test.sh`, CI on macOS, pure decision functions. It lacks the files every repo needs: a `CLAUDE.md`, agent pointer files, issue forms and a PR template.

## What is consistent already

Worth saying, because it is most of the hard part:

- Issue first and test first are written into every repo that has a rulebook.
- 100% coverage is enforced in five repos.
- Every app with data uses Supabase with row-level security.
- Every tested repo uses Vitest. Every app uses React and Vite. Both content sites use Astro.
- The Netlify pipeline (untrusted build, trusted preview, tag-and-deploy release) exists twice and matches.
- npm everywhere.

## Suggested order

Ordered by leverage: cheap changes that touch every repo first, large single-repo migrations last. Sizes are rough estimates on the scale the issue forms use (XS under two hours, S half a day, M a weekend, L several weekends). No dates: each item becomes an issue in its repo, and gets a date when it is scheduled.

### Wave 1: make every repo look the same from outside

Small, mechanical, low risk. One PR per repo.

| # | Change | Repos | Size each |
| --- | --- | --- | --- |
| 1 | `.nvmrc` = `24`, `engines.node` `>=24`, CI uses `node-version-file` | all six Node repos | XS |
| 2 | Script names: add `typecheck`, `lint`, `test:coverage`; make `test` a single run | Travel-OS, cloud129-site, cobalt | XS |
| 3 | Hooks from the kit | all but wish-list | XS |
| 4 | `CLAUDE.md` from the template; replace Copilot copies with pointers; add `AGENTS.md` | all | S |
| 5 | Issue forms and PR template from the kit | all but wish-list | XS |
| 6 | Remove the auth line from the committed `.npmrc` | cloud129-site | XS |
| 6a | Rename secrets and variables to the [registry](standards/secrets.md#the-registry) names: set the new name, merge, then delete the old one. Then move the shared tokens to the organization where D32 and the plan allow | easy-finances, Travel-OS, cloud129-site, and the two repos below | XS each |
| 7a | Apply [GitHub settings](standards/github-settings.md) (D12, D42). Done by the owner. Rules on `main` on public repos only, private ones after a paid plan | all | XS |
| 7b | Prettier from the kit, then one formatting commit (D4) | all six Node repos | XS to S |
| 7c | Dependabot from the kit (D11) | easy-finances, Travel-OS, cobalt, setup-scripts, this handbook | XS |
| 7d | Transfer into the `Q-Labs` organization (D32), then update Netlify's and local clones' remotes. A GitHub setting, done by the owner | cloud129-site, wish-list, and the untracked `dragonlily-splash` | XS |
| 8 | Update the cloud environment's setup script to install one Node version, and to point every session at this handbook | setup-scripts | XS |
| 8a | Install the handbook skills and run `/handbook-audit` to get the repo's exact list | all | XS |

### Wave 2: close the quality gaps

| # | Change | Repo | Size |
| --- | --- | --- | --- |
| 9 | Add ESLint (flat config) | cobalt, cloud129-site | S each |
| 10 | Move to the ESLint flat config | easy-finances | S |
| 11 | Coverage gate on `src/lib/` | cloud129-site | S |
| 13 | Update Cobalt to 0.3 | wish-list, cloud129-site | XS to S |
| 14 | Add a `verify` skill | every repo that runs | XS each |
| 15 | Add `quality.spec.ts` and `_headers` from the kit; fix what the spec reports | every repo with pages | S each, more where it finds a lot |
| 15a | Add the `webkit` Playwright project and its CI install (O7) | cloud129-site | XS |
| 15b | A bundle-size check in CI and Lighthouse CI on previews (O8). The first repo picks the bundle-size tool and adds its config to the kit | every repo with pages | S |
| 15c | Move production build values from Netlify into GitHub Actions variables (D7) | easy-finances | XS |
| 16 | Audit the public sites against every Critical and High rule of the [Front-End Checklist](standards/frontend-checklist.md) | cloud129-site | M |

### Wave 3: one host

| # | Change | Repo | Size |
| --- | --- | --- | --- |
| 17 | Vercel → Netlify: add `netlify.toml`, `_headers` and the three workflows. On hold: the owner keeps it on Vercel Hobby until a paid plan is justified (2026-12-06; [#31](https://github.com/qiheme/handbook/issues/31)) | portfolio | S |
| 18 | Move `api/` and the daily cron to Supabase Edge Functions, then Vercel → Netlify, then add the release workflow and automatic migrations. Steps: [Functions](blueprints/functions.md#moving-off-vercel-functions) | Travel-OS | L |
| 19 | First deploy: choose the host, prove the pipeline for a server-rendered app, update the blueprint | wish-list | M to L |

### Wave 4: the long ones

| # | Change | Repo | Size |
| --- | --- | --- | --- |
| 20 | JavaScript → TypeScript, file by file, starting with the pure modules (D10) | easy-finances | L |
| 21 | Adopt Cobalt and map its tokens into Tailwind | easy-finances | L |
| 22 | Tailwind token mapping; TanStack Query for server data | Travel-OS | M each. Optional: do it when those areas are next touched |
| 23 | Framework majors: React 19, Vite 8, Vitest 5, Astro 7, Storybook 10 | where behind | S to M each. Dependabot (D11) turns this into a steady trickle |

### Not worth doing

| Change | Why not |
| --- | --- |
| Rename existing migration files to a new scheme | Risk to applied history for no gain. The existing runner is tested |
| Replace React Router in a working app | Routing rewrites are expensive and change nothing for users |
| Rewrite plain CSS on tokens as Tailwind | It already uses the tokens. Convert a file when it is next rewritten |
| Modernise `stock-cerebro-client` | Untouched since 2022 on an unmaintained toolchain. Its features are being rebuilt inside `easy-finances` instead (D13), and the repo archived afterwards |

## Tracking

Every gap is a GitHub issue in its repo. An audit files one Task issue per required rule that is not met, all sub-issues of one tracking issue titled "Handbook audit: bring `<repo>` up to the Engineering Handbook standard". That tracking issue is the live list for a repo; this page is the overview. When a repo closes a gap, its issue closes with the pull request, and this page is updated in the handbook.
