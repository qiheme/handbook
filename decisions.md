# Decisions

Every choice in this handbook that is not yet settled, and every one the owner has settled, in one place. Each has a recommendation, the runner-up, and what it affects.

- **Proposed** means the handbook already tells new work to do this. Saying yes settles it. Saying no means changing the handbook.
- **In use** rules (one repo does it, and it works there) are not listed here. They are that repo's own settled choice, and become Adopted when a second repo follows.
- **Open** means the handbook does not pick. Someone has to.

To decide one: comment on the handbook's tracking issue or open a PR that changes the status here and on the page it links to.

## Needs a yes or no

The owner decided every earlier Proposed row on 2026-12-05 (issue #21). Open since then:

| # | Decision | Recommendation | Runner-up | Why the recommendation | Affects |
| --- | --- | --- | --- | --- | --- |
| D35 | A blueprint for tools: software the owner builds for their own use, run on a schedule, reporting to its owner | Adopt [Tool](blueprints/tool.md): the standalone Node CLI plus a GitHub Actions schedule behind a `FLAG_` switch, a watchdog, Postgres for memory, one email per new finding through Resend when the tool reports by email, a written stop rule, no release tags, and a home in the personal account | Keep using CLI and scripts, with each tool listing its schedule and alerts as deviations | Neither CLI and scripts nor Functions covers a scheduled job that reports to its owner, so each such repo would list the same deviations. A tool has no pages, so most of a product's gates do not apply. Issue #36 | `job-search-finder`; new tools; the audit script's Blueprint line |
| D36 | How work only the owner can do is tracked | One Task issue per action, labelled `owner-action`, assigned to the owner, with numbered steps, exact secret names, cost and what it unblocks. See [Owner actions](standards/workflow.md#owner-actions) | A checklist at the end of the pull request or chat | A checklist in a chat is lost when the chat ends, and is not visible from the board. Issue #36 | Every repo; the new-project skill |

## Open

| # | Question | Options | Who decides, and where |
| --- | --- | --- | --- |
| O1 | Auth for server-only (full-stack) apps | Supabase Auth, or Better-Auth | The owner, in the first project that needs it. Until then the handbook leans to Supabase Auth: one sign-in system to run |
| O2 | Host and pipeline for server-rendered apps | Netlify with Nitro's Netlify preset is the starting point | Whoever ships the first deploy on the full-stack blueprint. It is unproven |
| O4 | Mobile | Installable web app first; Expo if the device is needed | Decide on the first real mobile project. See [Not built yet](blueprints/other.md#mobile-app) |
| O9 | How a web app and its Edge Functions share pure code | One folder both runtimes import, with explicit file extensions; or a copy step; or keep the logic only in `supabase/functions/_shared/` and have the app import from there | The first repo to move a function that shares logic with its app. `Travel-OS` has an issue for it |
| O10 | What data a pull-request preview uses | The production project through row-level security (what the kit does today); demo mode on fixtures with no database client; or a second project migrated by CI | `Travel-OS` is trying demo mode. Decide here once it has run |

## Already settled

**Decided by the owner:**

- **D30, secret and variable names:** one registry of names on [Secrets and variables](standards/secrets.md). A value two or more repos share is set once at the organization, shared with selected repos. An ID that is not confidential is a variable. A feature flag is `FLAG_<NAME>`. One organization value is one place to rotate a leaked token. The `config-names` check is required. Issue #21.
- **D31, moving repos into the organization:** yes, so that they can read organization values. The list was replaced by D32's, which sorts repos by kind: `cloud129-site`, `dragonlily-splash` and `wish-list` move into `Q-Labs`, and `job-search-finder` stays personal. Private repos read organization values only on a paid organization plan. **No paid plan until one is needed:** both accounts stay on GitHub Free, because nothing yet needs more. The first private repo that needs rules on `main`, a `production` environment or a shared value reopens it. Issues #21 and #24.
- **D32, where a repo lives:** products in the `Q-Labs` organization, which is Cloud 12Nine's. Experiments, archives and open source under the personal account. Cobalt is a product itself, and stays in `Q-Labs`: products install it as `@q-labs/cobalt`. Applied, this moves `cloud129-site`, `dragonlily-splash` and `wish-list` into `Q-Labs`, and `speaker-materials` out of it. `job-search-finder` stays personal. Where `portfolio` lives is not decided: it waits on what part of it should be open. This list replaces the one in D31. See [Repo contract](standards/repo-contract.md#where-a-repo-lives). Issue #23.
- **D33, the organization's name:** it stays `Q-Labs`, with a Cloud 12Nine profile. A rename would move Cobalt's package scope and break every import, and Pages addresses would not redirect. Issue #23.
- **D34, where events go:** PostHog, US cloud, replacing D29's table in the project's own database. Events are sent with plain `fetch` from the one logger module, with no PostHog SDK, and the PostHog project discards IP addresses and location. The owner wants counts, funnels and trends without building a dashboard, and with no SDK the app still decides every field. Log lines and error reports are unchanged. See [Logging](standards/logging.md#events). Issue #32.
- **D37, browser support:** the Baseline policy on [Modern web platform](standards/web-platform.md#browser-support-policy). Widely available features are used freely. Newly available ones only behind feature detection with a working fallback. Nothing outside Baseline goes into core functionality. Each repo with an interface states it in its `CLAUDE.md`. Baseline is the yardstick agents already read, and a list of browser versions would go stale. Issue #38.
- **D38, Modern Web Guidance:** agents look up Google's guidance before building UI. It comes from the plugin on the owner's Claude account, or from its CLI, and is not copied into repos. This changed on 2026-12-26: the first version pinned the skill in every repo, which put 218 files (2.2 MB) in each one. The rules on [Modern web platform](standards/web-platform.md#the-rules) are required for new work, including a strict Content-Security-Policy. The checklist catches problems after the code is written; the guidance prevents them, and it is current. Issues #38 and #40.
- **D40, pull request size:** at most 400 changed lines in 20 files, with a short list of what does not count. Larger work is split, or the PR says why it cannot be. The owner asked for a reasonable review size after PRs of 95 files and 10,000 lines; the numbers follow published review guidance. The runner-up was no number, which leaves every agent to decide what is reasonable. CI checks it with `pr-size.yml`. It applies to new PRs only; those open on 2026-12-27 are exempt. See [Workflow](standards/workflow.md#keep-it-reviewable). Issues #44 and #46.
- **D41, breaking changes in a library:** a change is breaking if an app that upgrades without changing its code stops compiling, loses a function, or needs layout fixes. In beta (0.x) a breaking change is allowed, as a minor with a "Breaking:" changelog entry. From 1.0.0 it is a last resort: a major, after a deprecation. It is never a patch, and a visible style change is at least a minor. The old rule counted only API changes, so a default that hid an app's navigation passed as a compatible addition. The runner-up was the strict rules from the start, which would slow a library whose design is still settling. See [Library](blueprints/library.md#breaking-changes). Issue #48.
- **D42, GitHub settings:** one page, [GitHub settings](standards/github-settings.md), lists every setting, and every active repo is set to it. Settings had been applied by hand and differed from repo to repo. The runner-up was a settings file in each repo, applied by a GitHub App: one more service with admin rights, and still a copy per repo to drift. Issue #59.
- **D2, Node version:** Node 24, pinned as the major `24` in `.nvmrc`, with `engines.node` at `>=24`. Two repos are on it and it is supported until April 2028. Revisit after May 2027, when Node 26 has been LTS for long enough. Issue #21.
- **D4, code formatter:** Prettier, with no semicolons, single quotes and width 100. The style three repos already write. Each Node repo gets one formatting commit. Issue #21.
- **D6, app releases:** the version is bumped in the PR and the merge is tagged, with generated notes. Two repos do it, with a rollback path. semantic-release would be a second system. Issue #21.
- **D7, public build-time values:** GitHub Actions variables, for previews and production. The build runs on GitHub, so its inputs live there. `easy-finances` moves its production values out of Netlify. Issue #21.
- **D8, styling on content sites:** Tailwind on Cobalt tokens for new sites. Existing plain-CSS sites are not converted. Issue #21.
- **D9, default branch:** `main` everywhere. The kit's workflows name the branch. Three repos are renamed, this one included. Issue #21.
- **D10, TypeScript in `easy-finances`:** migrate file by file, pure modules first. Issue #21.
- **D11, dependency updates:** Dependabot, weekly, minor and patch grouped. Built into GitHub. Issue #21.
- **D12, protect `main`:** the CI check is required and nobody pushes to `main` directly. The gate cannot be skipped. GitHub Free offers this on public repos only, so it applies to those now and to private repos once a plan pays for it. Issues #21 and #24.
- **D14, this handbook is public:** it stays public, with stack-level facts only. Agents and new developers read it with no access setup. Issue #21.
- **D15, front-end quality bar:** the [Front-End Checklist](standards/frontend-checklist.md). Critical rules block a merge; High rules are required for new work and before launch. Issue #21.
- **D16, automated checks:** [`quality.spec.ts`](kit/e2e/quality.spec.ts) in every Playwright suite, with `@axe-core/playwright`. A check on every PR does not depend on memory. Issue #21.
- **D17, security headers:** a `_headers` file in every Netlify site, plus a Content-Security-Policy per app. The file travels with the prebuilt upload. Issue #21.
- **D18, conformance check in CI:** `audit.mjs` runs on every pull request, and becomes a required check once that repo's gaps are closed or listed as deviations. Issue #21.
- **D19, other agent files:** `AGENTS.md` and Copilot's file are one-line pointers to `CLAUDE.md`. The copies had already drifted. Issue #21.
- **D20, version rule:** a repo may trail the baseline by one major version; two behind is a Task. Issue #21.
- **D22, architecture documents:** three pages in the repo, as [Architecture](standards/architecture.md) describes. Reviewed in the pull request and changed with the code. Issue #21.
- **D23, decision records:** one short record per decision in `docs/decisions/`, with its runner-up and what would reopen it. A new runtime dependency always has one. Issue #21.
- **D24, a table or a JSON column:** the rule on [Data](standards/data.md). Whole-document writes let two devices overwrite each other. Issue #21.
- **D25, what a write returns:** every data-layer function returns a result, and the screen shows "saved" only after the server confirms. Issue #21.
- **D29, logging:** three kinds of record, each with one home, as [Logging](standards/logging.md) describes. The home for events was changed by D34. One logger module per repo and no `console` call outside it. Issue #21.
- **O6, error monitoring:** no error tracker yet. The interim rule on [Logging](standards/logging.md#errors) stands. Reopen when the first app has real users. Issue #21.
- **O7, browsers in end-to-end tests:** Chromium in every project. Public sites also run WebKit, Safari's engine, which covers iPhone visitors. Apps behind a login stay on Chromium. Issue #21.
- **O8, performance budget:** three layers. A bundle-size check in CI blocks a merge. Lighthouse CI on the preview reports and only warns, because its scores vary from run to run. A Lighthouse audit by hand before launch. Not yet done in any repo. Issue #21.
- **D1, one host:** Netlify hosts every site and app, built on GitHub Actions. The two repos on Vercel move. One pipeline to maintain, and tests gate every deploy. Issue #13.
- **D3, router and server data for new web apps:** TanStack Router and TanStack Query. The same pair as the full-stack blueprint, so an app can grow without a rewrite. An existing React Router app keeps its router. Issue #13.
- **D5, migrations for browser-direct apps:** Supabase CLI file naming, applied by `supabase db push` in the release workflow. Not yet proven in a repo. The one repo with its own runner keeps it. Issue #13.
- **D21, deploys:** every merge is tagged, and production deploys only from the tag. A tag names exactly what is live, and a rollback is a re-run with an older tag. Issue #13.
- **O3, how Edge Functions are deployed:** by the release workflow, with `supabase functions deploy`. Not yet done in any repo: the first to do it writes the steps on the [Functions](blueprints/functions.md) page. Issue #13.
- **O5, scheduled jobs:** Supabase Cron calling the function. Not yet done in any repo. Issue #13.
- **D28, issue titles:** a title starts with the kind of work in brackets (`[UI]`, `[Data]`, `[Logic]`, `[API]`, `[Infra]`, `[QA]`, `[Content]`, `[Docs]`, `[DS]`), not the issue type. The type badge already shows the type, and the kind is what makes a list of stories scannable. Issue #15.
- **D26, Storybook:** every React app and library runs Storybook 10, with a story file for every component, one story per variant and state. CI builds it. Static sites are exempt: Storybook's own frameworks do not render `.astro` components. Issue #10.
- **D27, JSDoc:** every export in `src/` of a static site, web app, full-stack app or library has a JSDoc comment, enforced by `eslint-plugin-jsdoc` in the kit's lint config. Libraries were added on 2026-12-27: their comments ship in the type declarations, so every app that installs one sees them. Issues #10 and #52.
- **D13, `stock-cerebro-client`:** its features (watchlist, quotes, market news) move into `easy-finances`, rebuilt on that repo's stack, and the repo is archived once they ship. Tracked in that repo's epic for the move. Its 13 audit findings are not filed one by one, because the code is being retired, not fixed.

For the record, these came out of the survey with no real contest: TypeScript, npm, React and Vite, Astro for content, Supabase, Cobalt, Vitest at 100% coverage, Playwright, ESLint flat config, husky, GitHub Actions, issue first, test first, conventional commits, `CLAUDE.md` as the rulebook. Reasons are on [The stack](standards/stack.md).

## How a decision gets recorded

1. A PR to this repo changes the row's status here and on the page that states the rule.
2. If the decision changes what a repo should do, [Adoption](adoption.md) gets a row.
3. Decided rows move to "Already settled" with a one-line reason. Rejected ones are deleted along with the rule they proposed.
