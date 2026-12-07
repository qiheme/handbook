# Blueprint: Tool

For software the owner builds for their own use. It runs on a schedule or on demand, does one job, and reports to its owner. It has one user, no sign-up and no customers, and nothing about it is sold.

**Reference repo:** `job-search-finder` (private). Node 24 CLI in TypeScript, Playwright, Supabase Postgres through Drizzle, scheduled on GitHub Actions.

**Status:** Proposed ([D35](../decisions.md#needs-a-yes-or-no)). The reference repo has built and tested everything below; its schedule is not switched on yet. Each rule's own status is in its table.

## Tool or product?

The difference decides where the repo lives, how much of the standard applies, and when to stop building.

| | Tool | Product |
| --- | --- | --- |
| Who uses it | The owner | Customers, clients or the public |
| Interface | None, or a terminal. It reports by email | Pages people sign in to |
| Where it runs | A scheduled GitHub Actions job, or the owner's terminal | A host: Netlify, Supabase |
| Release | The default branch is what runs. No tags, no deploy | Tag every merge, deploy the tag ([CI/CD](../standards/ci-cd.md#releases)) |
| When it is done | When it has earned its keep, or a written measure says to stop | Never: it is maintained while it is sold |
| Repo home | The personal account | The `Q-Labs` organization ([Repo contract](../standards/repo-contract.md#where-a-repo-lives)) |

**A tool becomes a product** the day someone other than the owner uses it, it gets a sign-in, or it is sold. Then it moves to the organization and takes the product blueprint that fits.

## The stack

A tool is the [CLI and scripts](cli-and-scripts.md) blueprint's standalone Node CLI, plus a schedule, a place to remember what it has seen, and a way to report.

| Layer | Choice | Status |
| --- | --- | --- |
| Runtime | Node 24, strict TypeScript, run directly by Node | In use (one repo) |
| Layout | Decisions in pure modules in `src/`; each command a thin file in `bin/` that builds the real ports and calls them | In use (one repo). The same rule as [CLI and scripts](cli-and-scripts.md#rules) |
| Tests | Vitest, 100% on `src/`. An end-to-end run of the built CLI against recorded inputs | In use (one repo) |
| Schedule | A GitHub Actions `schedule` workflow, with `workflow_dispatch` for a run by hand | Proposed. Built, not yet switched on |
| Memory between runs | Supabase Postgres through Drizzle, from the CLI only, never from a browser ([Data](../standards/data.md)) | Proposed. Built, not yet provisioned |
| Report | One email to the owner, through a transactional email API | Proposed. Built, not yet provisioned |
| A browser, when a page must be read as a person sees it | Playwright Chromium | In use (one repo) |
| Intake from other tools | A [Functions](functions.md) endpoint, when other tools must add work for it | Proposed |

What it does not have: Cobalt, Tailwind, Storybook, previews and the [Front-end checklist](../standards/frontend-checklist.md). There are no pages. A dashboard added later makes the repo a tool plus a [Web app](web-app.md), and that part follows its own blueprint.

## Folder layout

```
bin/              One file per command. The only impure files. Excluded from coverage
src/              Pure modules: what to fetch, what changed, what to report
  adapters/       One per outside source, behind one contract, when there is more than one source
tests/
  fixtures/       Recorded responses. Tests never reach the network
.github/workflows/
  ci.yml          The standard gates
  <job>.yml       The schedule
  watchdog.yml    The check that the schedule ran
drizzle/          Migrations, when the tool has a database
docs/             Architecture, and research notes on each outside source
```

## Rules for this blueprint

| Rule | Why | Status |
| --- | --- | --- |
| **A run with no flags changes nothing.** It reads recorded inputs and prints what it would do. Writing to the database, sending email or reaching a live source each needs its own flag | Anyone can run the tool to see what it does without side effects. The same rule as `--dry-run` in [CLI and scripts](cli-and-scripts.md#rules), made the default | In use (one repo) |
| **The schedule is off until a switch is `true`.** Name the switch `FLAG_<JOB>`, a repository variable, and check it in the job's `if:` | The workflow can merge before its secrets exist, without failing every hour. The name follows [Secrets and variables](../standards/secrets.md) | Proposed. Built, not yet switched on |
| **Estimate the Actions minutes before switching the schedule on**, in the README, and check the usage page after the first day. Narrow the hours before buying minutes | A private repo has a monthly allowance. A job that installs a browser every run uses it fast | Proposed |
| **Report only what is new, once.** Remember what was reported, and mark it reported only after the email is accepted | A repeated report is noise the owner learns to ignore. Marking first loses a report when the send fails | Proposed. Built, not yet switched on |
| **Say when it is broken.** A failed run turns the workflow red and emails once. A separate, cheap watchdog workflow emails when no run has completed for a set time | A scheduled job that fails quietly is worse than none. The watchdog catches a schedule GitHub disabled, which the job itself cannot | Proposed. Built, not yet switched on |
| **A failed or partial read is never read as "nothing there"** | A short read that looks like an empty result hides breakage as good news | In use (one repo) |
| **Secrets come from GitHub secrets in the workflow, and a git-ignored env file on the owner's machine.** Never from the database or the repo | One place per environment. Names follow [Secrets and variables](../standards/secrets.md). Report addresses are `ALERT_EMAIL_TO` and `ALERT_EMAIL_FROM` | In use (one repo) |
| **No information about people in the database** unless the tool's purpose needs it, and a test fails the build if a column for it appears | The owner's data stays in the owner's own systems. A tool's database is the least protected place it could go | In use (one repo) |
| **Write down the stop rule before building past the first slice.** One issue says what will be measured, when, and what result would mean keep, change or stop. Later work is parked until it is read | A tool competes with the work it was built to help. Without a written measure it is built forever | Proposed |
| **Everything only the owner can do is an issue** with the `owner-action` label | See [Owner actions](../standards/workflow.md#owner-actions). A tool's code is often finished long before its accounts and secrets exist | Proposed ([D36](../decisions.md#needs-a-yes-or-no)) |
| **No release tags.** The scheduled job runs the default branch. Version the CLI only if another repo installs it | Nothing is deployed, so there is nothing to tag and deploy. A merge to `main` is the release | Proposed |

## Create it

1. Create the repo under the personal account, private unless it is meant to be open source.
2. Follow [CLI and scripts: a standalone Node CLI](cli-and-scripts.md#a-standalone-node-cli) for the layout, the scripts and the gates.
3. In `CLAUDE.md`, write `**Blueprint:** [Tool](https://qiheme.github.io/handbook/#/blueprints/tool)`. The conformance script then applies the CLI checks.
4. Open the stop-rule issue before the second slice.
5. Open an `owner-action` issue for each account, secret and setting the schedule will need, as soon as the code that needs it is designed.

## Not decided

- Whether a tool that needs to run more often than hourly, or for longer than a job allows, moves to a persistent worker. The reference repo has parked it until its stop rule is read.
- Whether the schedule should move to Supabase Cron, which the [Functions](functions.md) blueprint uses (O5), when a tool needs a browser that Edge Functions cannot run.
