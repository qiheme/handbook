# Workflow

How a piece of work goes from idea to production. The same in every repo.

```mermaid
flowchart LR
    issue["1 Issue"] --> branch["2 Branch"]
    branch --> red["3 Red<br/>failing test"]
    red --> green["4 Green<br/>minimum code"]
    green --> refactor["5 Refactor"]
    refactor -->|"next unit"| red
    refactor --> pr["6 Pull request"]
    pr --> ci{"CI green?<br/>Preview checked?"}
    ci -->|no| red
    ci -->|yes| merge["7 Squash merge"]
    merge --> release["8 Tag, then deploy the tag"]
```

## 1. Every piece of work starts with an issue

- No issue, no code. If none exists, open one first. The issue is the description of the work.
- Use the form: **Feature** (users can see it), **Bug** (something is broken), **Task** (refactor, tooling, tests, infrastructure). Set the Issue Type. A larger effort is an **Epic** with sub-issues.
- **The title starts with the kind of work**, in brackets, from the list below: `[UI] Flight detail`. Do not write the issue type in the title. An epic has a plain name and no bracket. Decided by the owner ([D28](../decisions.md)).
- Attach it to its parent issue as a sub-issue when there is one.
- **Audit findings are issues.** When an audit of a repo finds a required rule not met, each finding is logged as a Task issue in that repo, as a sub-issue of one tracking issue. The audit skill does this itself. See [Agents](agents.md#auditing-a-repo).
- **An epic that changes data, server code, hosting, an outside service or a dependency starts with its architecture.** The target page and its decision records come before the first story. Decided by the owner ([D22, D23](../decisions.md)): see [Architecture](architecture.md).
- **Anything only the owner can do is an issue of its own**, labelled `owner-action`. Proposed ([D36](../decisions.md#needs-a-yes-or-no)). See [Owner actions](#owner-actions).
- **Out-of-scope discoveries are filed, not fixed.** If you find something that should change but is not this task, open an issue and carry on. Reference it in a code comment if it matters right there: `// TODO: see #42`.

### Kinds of work

The type says what an issue is: a Feature, a Bug, a Task. The badge beside the title already shows it. The bracket says what kind of work it takes, which the type cannot. Under an epic, that is the difference between a list of thirty "Feature" rows and a list you can scan for the migrations.

| Prefix | The work is | Example |
| --- | --- | --- |
| `[UI]` | A screen or a component | `[UI] Flight detail` |
| `[Data]` | A table, a migration, a schema, the data layer | `[Data] Expenses and settlements` |
| `[Logic]` | A pure module with no screen | `[Logic] Ledger maths` |
| `[API]` | Server-side code: a function, a webhook, a scheduled job | `[API] Inbox ingest as an Edge Function` |
| `[Infra]` | The pipeline, the host, tooling, repo set-up | `[Infra] Leave Vercel` |
| `[QA]` | A test pass: accessibility, end-to-end, visual | `[QA] Accessibility pass` |
| `[Content]` | Copy or rules checked against a source | `[Content] Verify every rule line` |
| `[Docs]` | Documents only | `[Docs] README and CLAUDE.md updates` |
| `[DS]` | The design system, or adopting a release of it | `[DS] Add the warm tokens` |

- **One prefix per issue.** If a story needs two, name it for the part a user or reviewer would look at first. A story that adds a table and its screen is `[UI]`; the table is in its Architecture section.
- **The list is fixed.** A new kind is a change to this page, so the prefixes stay comparable across repos and on one project board.
- An item parked for later has no bracket until it is scheduled.

### Owner actions

Proposed ([D36](../decisions.md#needs-a-yes-or-no)).

Some steps no agent and no other developer can take: opening an account, paying, creating a project in a vendor's dashboard, setting a secret, verifying a domain, accepting a risk. Each one is a **Task** issue of its own, so it is tracked where the work is and not lost in a chat.

| Rule | Why |
| --- | --- |
| **Label it `owner-action` and assign it to the owner.** The title is the kind and the action: `[Infra] Create the Supabase project` | One filter shows everything waiting on the owner, across every repo |
| **The body is numbered steps** the owner can follow without reading the code: where to click or the command to run, and the exact name of every secret and variable, from [Secrets and variables](secrets.md) | The owner does these rarely and cold. A name typed differently is a value the code never reads |
| **Say what it costs**, with where the price was checked, or "not verified" | Money is the owner's decision. A guessed price is worse than none |
| **Say what it unblocks and how to confirm it is done**: the issue or PR waiting on it, and the command or page that shows it worked | The owner can order the list. Whoever picks the work up next knows it is safe to continue |
| **Never put a secret value in the issue**, a comment or a chat. The issue names the secret; the owner sets the value | Issues are read by everyone with access, and copied into notifications |
| **Link it from what it blocks**, and do not work around it | A workaround (a personal token, a hard-coded value, a skipped check) becomes the permanent design |
| **When several gate one release, put them in a milestone** with the code issues they unblock | The milestone's progress bar is the release's status |

Until D36 is decided, the new-project skill still ends with a checklist, and offers to file these issues.

## 2. Branch from the issue

`feat/<issue>-short-slug` or `fix/<issue>-short-slug`. Example: `feat/12-share-page`.

Agents working in a cloud session use the branch the session assigns them.

## 3 to 5. Test first: red, green, refactor

Applies to every piece of logic. Layout, copy and styling changes are exempt. Any component with a condition or a computed value is logic.

1. **Red.** Write the failing test first, with a stub that compiles but returns the wrong answer. Run it. It must fail *for the reason you intended*, not because a file is missing.
2. **Green.** Write the minimum code that passes. Reach 100% coverage on the files you touched before moving on.
3. **Refactor.** Clean up with the tests green. No new behaviour.

The cycle is per unit of work, not per PR. One behaviour goes all the way round before the next starts.

Commit each phase. This is why quality gates run on push, not on commit: the red commit has to be committable.

More: [Testing](testing.md).

## Commits

Conventional commits, with the issue number at the end.

```
type(scope): short description (#issue)
```

| Type | Use for |
| --- | --- |
| `feat` | New behaviour |
| `fix` | A bug fix |
| `test` | Tests only. The red phase: `test(cart): red — empty cart totals zero (#9)` |
| `refactor` | No behaviour change |
| `docs` | Documentation only |
| `chore` | Tooling, dependencies, config |
| `ci` | Workflow files |

Examples:

```
test(cart): red — discount never drops the total below zero (#6)
feat(cart): green — clamp discounted total at zero (#6)
refactor(cart): extract price rounding (#6)
```

One repo writes the issue first, as `feat(#7): add wizard`. That is an accepted older form. New repos use the shape above.

## 6. Pull request

- **Title:** conventional commit style. It becomes the squash commit.
- **Body:** follow the PR template. It must contain:
  - `Closes #<n>` (or `Part of #<n>` when the issue stays open).
  - **Evidence it works at runtime.** Not "CI is green". What you ran, what you saw, and a screenshot for anything visible.
- **Version bump** in the PR when the repo is a deployed app and the change is user-facing. See [CI/CD](ci-cd.md#releases).
- **Docs** updated in the same PR when behaviour, structure, setup or conventions change.
- Open it ready for review, not as a draft, unless you are asking for early feedback.
- **Size:** 400 changed lines and 20 files at most. See [Keep it reviewable](#keep-it-reviewable).

### Keep it reviewable

**A pull request changes at most 400 lines, added plus deleted, in at most 20 files.** Decided by the owner ([D40](../decisions.md)). A reviewer finds fewer defects past about 400 lines ([SmartBear's study at Cisco](https://smartbear.com/learn/code-review/best-practices-for-peer-code-review)), and a change spread over many files is harder to follow than the same change in one ([Google's guide](https://google.github.io/eng-practices/review/developer/small-cls.html)). A pull request nobody can read gets approved, not reviewed.

These are ceilings, not targets. Tests count, because they are reviewed too.

| Does not count | Condition |
| --- | --- |
| Lockfiles and generated files (types, snapshots) | A command produced them. The PR names it |
| Whole files deleted, and files moved with no edits | None |
| Files copied from the [kit](../kit/README.md) | Unchanged, in a commit of their own. Lines you edit count |
| Formatting | Alone in its own PR, made by the formatter. The PR names the command, so a reviewer can run it again |

Third-party code is not on the list. Install it as a dependency instead of copying it in.

Measure before you open the PR. This leaves out the lockfile, deleted files and plain moves; subtract the other exceptions yourself. An image or other binary file counts as a file with no lines. The command also counts a binary file that only moved, so subtract that too.

```bash
base=origin/main  # in a stack: origin/<the branch this PR targets>
git fetch origin
git diff --numstat -M --diff-filter=d "$base"...HEAD -- . ':(exclude,glob)**/package-lock.json' \
  | awk '$1 == "-" || $1 + $2 > 0 { files++; lines += $1 + $2 } END { print files + 0 " files, " lines + 0 " lines" }'
```

**If it cannot be split**, say why under Size in the PR, and which files to read first. "It was all one task" is not a reason. Past 1,000 counted lines, an agent asks the owner before opening it.

#### How to split

Plan the split in the issue, before writing code. If the work will not fit one PR, give the issue sub-issues, one PR each.

1. **Separate the kinds of change.** A refactor, a dependency upgrade and a formatting pass each get their own PR, before the feature that needs them.
2. **Then cut the feature into slices** that each do one thing and can merge alone: the migration, the pure logic with its tests, the screen.
3. **Every PR leaves `main` working**, with its own tests and docs. A slice users should not see yet goes behind a flag.
4. **Branch each PR from `main` when you can.** PRs that do not depend on each other merge in any order.

#### When one PR needs another

A stack is a chain of PRs where each one targets the branch of the one below it. Use one only when the second PR cannot work without the first. Stacks go wrong at the merge: a PR can land in an old branch instead of `main`, and a squash merge makes the next PR conflict.

Use [GitHub's stacked pull requests](https://docs.github.com/en/pull-requests/get-started/about-stacked-prs), made with the `gh stack` extension. GitHub then merges from the bottom up, and retargets and rebases what is left. Not yet run in one of our repos.

If the PRs are only based on each other's branches, with no GitHub stack, merge one at a time:

1. Say the merge order at the top of every PR in the chain.
2. Squash merge the bottom PR, the one that targets `main`.
3. Change the next PR's base to `main`.
4. Merge `main` into its branch and resolve the conflicts. Its diff must now show only its own change.
5. Wait for CI, check that the base says `main`, then merge. Repeat from step 3.

### Before you ask for review

| Check | Command |
| --- | --- |
| Lint | `npm run lint` |
| Types | `npm run typecheck` |
| Tests and coverage | `npm run test:coverage` |
| Build | `npm run build` |
| End-to-end, if the repo has it | `npm run test:e2e` |
| It is [a reviewable size](#keep-it-reviewable) | The `git diff` command above |
| It works in the running app | The repo's `verify` skill, or by hand |
| UI changes meet the [Front-end checklist](frontend-checklist.md) | Agent review against the checklist: Critical and High findings fixed |

### Answering review comments

1. Reply to the comment: what changed and why. If you disagree, say so and explain.
2. React: 👍 when the feedback was right, 👎 with a short reason when it does not apply.
3. Resolve the thread once the fix is pushed.

## 7. Merge

Squash merge when CI is green and the preview has been looked at. Delete the branch.

Never, to get a green check: skip, disable or delete a test. Lower a coverage threshold. Add a coverage exclusion without a written reason a reviewer would accept.

## 8. Release

Merging to `main` tags the merged commit, then deploys that tag. A bumped version gets `v<version>` and a GitHub Release; any other merge gets the next build tag, `v<version>+<n>`. Nothing is deployed by hand, and nothing untagged is deployed. Decided by the owner (D21); no repo runs it yet. See [CI/CD](ci-cd.md#releases).

## Planning

- Larger efforts are an **Epic** issue with sub-issues. Each PR links its issue.
- Issues carry Priority, Effort and Project fields on the roadmap board where the repo is on it.
- A **Spike** is a time-boxed question. Its output is a decision written into the issue, not code.

### The MVP, epics and milestones

Proposed ([D39](../decisions.md#needs-a-yes-or-no)). The [`handbook-triage`](agents.md#triaging-a-repos-work) skill applies these rules to a repo.

The **MVP** (minimum viable product) is the smallest release that lets one named user finish one job.

| Rule | Why |
| --- | --- |
| **The MVP is one sentence, in the description of a milestone named `MVP`**: who the user is and what they can finish | Without a written line, every feature is arguably in. The milestone is where the work is counted |
| **An epic says what an issue belongs to. A milestone says which release needs it** | They answer different questions. An issue wanted later keeps its epic and has no milestone |
| **An epic needs one outcome and at least three issues.** No "Misc" epic | An epic nobody can finish is a label |
| **Milestones go on the issues that do the work, not on epics** | An epic counted beside its own sub-issues makes the progress bar wrong, and holds the milestone open |
| **A built feature outside the MVP goes behind a flag**, one issue each, in the `MVP` milestone | It has to be hidden before the MVP ships, not after |
| **Those issues sit under one epic, `Parked: decide after the MVP`**, outside the milestone. Its table records Ship or Remove for each feature, decided when the `MVP` milestone closes | Each flag is a second path to test. Without a moment to decide, it stays for good |
| **Either decision deletes the flag** | Ship removes the check. Remove removes the code |
| **Work not yet built is never parked** | There is nothing to hide. It is an issue with no milestone |
| **A flag hides, it does not protect.** Server code behind a parked feature checks its own flag, and access rules stay on | A browser flag and the code behind it are in the public bundle |

Flag names: [Secrets and variables](secrets.md#the-rules).
