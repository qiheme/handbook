# GitHub settings

Every GitHub setting a repo has, in one place. A repo is either set like this or lists the difference in its `CLAUDE.md`.

Decided by the owner ([D42](../decisions.md)) unless a row says otherwise. Settings live on GitHub, not in the code, so nobody sees them change in a pull request. That is how repos drift apart, and why this page is exact.

**Two groups.** Files in the repo (Dependabot) change by pull request. Settings on GitHub need the owner's admin rights: an agent's cloud session can read some of them and change none.

## Check and apply

Run from a clone of this handbook, with the `gh` CLI signed in as the owner:

```bash
node scripts/github-settings.mjs           # list what differs, change nothing
node scripts/github-settings.mjs --apply   # fix it, then list what is left by hand
```

It covers every active repo. A new repo, or a renamed CI job, is a one-line change to the list at the top of the script. Change a value on this page and in the script together.

## What the plan allows

Both the personal account and the `Q-Labs` organization stay on **GitHub Free** until a paid plan is needed ([D31](../decisions.md)). On Free, some settings exist on public repos only:

| Setting | Public repo | Private repo on Free |
| --- | --- | --- |
| Rules on `main` | Yes | No ([GitHub docs](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)) |
| Secret scanning, push protection, private vulnerability reports | Yes | No |
| `production` environment | Yes | No ([Secrets and variables](secrets.md#which-level-and-what-the-plan-allows)) |
| Everything else on this page | Yes | Yes |

A private repo has no gate on GitHub's side. Its rules are the same, kept by hand: open a pull request, press **Update branch** when it is behind `main`, and merge only when CI is green on the result. GitHub shows that button because [Always suggest updating branches](#general) is on, but it does not block the merge.

## General

Settings → General.

| Setting | Value | Why |
| --- | --- | --- |
| Default branch | `main` (D9) | One name means one set of workflow files |
| Issues | On | Every change starts with one |
| Issue types | Feature, Bug, Task, where the account offers them | The issue forms set the type |
| Wiki, Discussions | Off | Docs live in the repo and change by pull request. Turning a wiki off hides its pages and does not delete them |
| Projects | Not set by this standard | |
| Merge commits, rebase merging | Off | One way to merge, one commit per pull request |
| Squash merging | On. Title: the pull request title. Message: the commit messages | The title follows conventional commits, so `main` does too |
| Always suggest updating branches | On | The rules on `main` require an up-to-date branch. This is the button that does it |
| Auto-merge | Off | The owner looks at the preview before merging |
| Automatically delete head branches | On | Old branches pile up. A pull request stacked on a deleted branch [is moved to `main` by GitHub](https://github.blog/changelog/2020-05-19-pull-request-retargeting), so it cannot land in the old branch |

## Rules on main

Settings → Rules → Rulesets. Public repos. One ruleset named `main`, active, on the default branch ([D12](../decisions.md)).

| Rule | Value | Why |
| --- | --- | --- |
| Restrict deletions, block force pushes | On | History on `main` is permanent |
| Require a pull request | On, with 0 approvals. Squash is the only merge method | Nobody pushes directly. There is one owner, and GitHub does not let an author approve their own pull request |
| Require status checks | Every CI job that runs on every pull request, from GitHub Actions only | The gate cannot be skipped |
| Require branches to be up to date | On | Two pull requests can each pass alone and break together |
| Bypass list | Empty | The owner is held to the gate too |

**Do not require a job that is sometimes skipped by a path or branch filter.** GitHub waits for it forever and the pull request cannot merge. `PR size` is not required: it is a prompt to split, not a correctness check.

Use a ruleset, not the older "Branch protection rules". Both work, and both apply when both exist, but a ruleset can be read without admin rights, so an agent can check it. Delete the older rule once the ruleset is active.

## Actions

Settings → Actions → General.

| Setting | Value | Why |
| --- | --- | --- |
| Actions permissions | All actions and reusable workflows | An allow list would need an edit for each new action. Dependabot keeps them current |
| Workflow permissions | Read repository contents and packages | A workflow that writes says so in its own `permissions:` ([CI/CD](ci-cd.md)) |
| Allow GitHub Actions to create and approve pull requests | Off | No workflow does. A leaked token cannot approve its own change |
| Secrets, variables, environments | See [Secrets and variables](secrets.md) | One page owns the names and levels |

## Security

Settings → Advanced Security.

| Setting | Repos | Why |
| --- | --- | --- |
| Dependency graph, Dependabot alerts, Dependabot security updates | All | A known hole gets a pull request without waiting for the weekly run |
| Secret scanning, push protection | Public | A pushed key is stopped before it is public |
| Private vulnerability reporting | Public | A stranger can report a hole without opening a public issue |
| Code scanning (CodeQL) | Not set by this standard | Not tried in any repo yet |

## Dependabot

[D11](../decisions.md). Copy [`kit/common/.github/dependabot.yml`](../kit/common/.github/dependabot.yml), then cut what does not apply:

| Repo | Keep |
| --- | --- |
| Node, installs `@q-labs/cobalt` | The whole file |
| Node, no Cobalt | Both `updates` entries. Delete `registries:` in both places, and the comment about the token. With a registry it cannot sign in to, Dependabot opens no npm pull requests: on 2026-12-31 the three repos in that state had received none, only GitHub Actions ones |
| No `package.json` (this handbook, shell scripts) | Only the `github-actions` entry |

What to expect each week, at most: one pull request with every minor and patch update, one per major update, and one for GitHub Actions. An action's major update comes in that last one.

**A repo that installs Cobalt needs `COBALT_PACKAGES_TOKEN` twice:** as an Actions secret and as a **Dependabot** secret (Settings → Secrets and variables → Dependabot). A run that Dependabot starts cannot read Actions secrets, so without the second one CI on every Dependabot pull request fails at `npm ci` with a 401.

## Labels

| Label | For |
| --- | --- |
| `oversize` | Lets a large pull request pass the size check ([Workflow](workflow.md#keep-it-reviewable)) |
| `owner-action` | Work only the owner can do. Proposed ([D36](../decisions.md#needs-a-yes-or-no)) |
| `dependencies` | Set by Dependabot |

Other labels are the repo's own choice.
