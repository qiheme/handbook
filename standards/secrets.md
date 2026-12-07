# Secrets and variables

One name for each value, the same in every repo and every place it is stored. Each value is set once, at the highest level that holds the same value for every repo that reads it.

This page owns the names and the levels. Where a secret may live at all (and where it never may) is on [Security](security.md#where-each-secret-goes).

**Terms.** A **secret** is a value GitHub encrypts and hides in logs. A **variable** is a plain value anyone with access to the repo can read. Both can be set at three **levels**: the **organization** (shared with chosen repos), the **repository**, or an **environment** such as `production` (only a job that names the environment gets it).

## The rules

| Rule | Why | Status |
| --- | --- | --- |
| **One name per value, everywhere.** The GitHub secret, the variable the code reads, the line in `.env.example`, the Supabase Function secret and the Netlify setting all use the same name. A workflow's `env:` renames a value only when a tool reads a fixed name: `NODE_AUTH_TOKEN` for `actions/setup-node`, `GH_TOKEN` for the `gh` CLI | One name to search for. A rename in the middle is where a value gets lost | Adopted. Every workflow in the surveyed repos follows it |
| **`UPPER_SNAKE_CASE`, service first: `<SERVICE>_<WHAT>`.** When a vendor's tool reads a name from the environment, use the vendor's name exactly (`NETLIFY_AUTH_TOKEN`, `SUPABASE_ACCESS_TOKEN`, `ANTHROPIC_API_KEY`) | The tool picks the value up with no mapping. Names sort by service, so a service's values are listed together | Adopted |
| **The suffix says what kind of value it is.** See [Suffixes](#suffixes) | A reader can tell from the name alone whether a value is confidential | Decided by the owner ([D30](../decisions.md)) |
| **A secret only when the value is confidential.** An ID that is not confidential, such as a Netlify site ID or a Supabase project ref, is a variable | A secret is masked in logs, which hides it exactly when you are debugging a deploy. A variable can be read back to check it is right | Decided by the owner ([D30](../decisions.md)) |
| **`VITE_` (Vite) or `PUBLIC_` (Astro) marks a value compiled into the browser bundle.** After the prefix, the same name the value would have anywhere else: `VITE_SUPABASE_URL` | The prefix is what makes the build expose it. Anything with it is public, so it is never a secret | Adopted |
| **A feature flag is `FLAG_<NAME>`**, with the build prefix when the browser reads it (`VITE_FLAG_<NAME>`, `PUBLIC_FLAG_<NAME>`). It is on only when the value is exactly `true`. Nothing else starts with `FLAG_` | One search finds every flag. A flag that is off unless set cannot be turned on by a typo | In use (one repo); decided by the owner for every repo ([D30](../decisions.md)) |
| **Set a value at the highest level that holds one value for every repo that reads it.** Two or more repos with the same value: the organization. One repo: the repository. Only the production deploy: the `production` environment | One place to rotate a leaked token, not one per repo. A new repo needs nothing set to use a shared value | Decided by the owner ([D30](../decisions.md)) |
| **An organization value is shared with selected repositories**, never with all of them | A new repo, or a fork's workflow, does not inherit deploy credentials by default | Decided by the owner ([D30](../decisions.md)) |
| **A repo does not keep its own copy of an organization value.** Delete it when the value moves up. A repo that must differ on purpose says so in its README's Deployment section | When a name exists at two levels, the lower one wins ([GitHub docs](https://docs.github.com/en/actions/reference/security/secrets)). A forgotten repo copy keeps serving the old token after a rotation | Decided by the owner ([D30](../decisions.md)) |

## Suffixes

| Suffix | What it holds | Confidential | Example |
| --- | --- | --- | --- |
| `_TOKEN` | An access token issued to a person or account | Yes | `NETLIFY_AUTH_TOKEN` |
| `_API_KEY` | A key a vendor issues for its API | Yes | `ANTHROPIC_API_KEY` |
| `_SECRET` | A shared secret this app generates, for example to sign a webhook or a scheduled call | Yes | `<PURPOSE>_SECRET` |
| `_PASSWORD` | A password | Yes | `DOCS_PASSWORD` |
| `_URL` | An address. A database connection string carries a password, so it is confidential | Database: yes. Otherwise no | `DIRECT_URL`, `VITE_SUPABASE_URL` |
| `_ID`, `_REF` | An identifier | No | `NETLIFY_SITE_ID`, `SUPABASE_PROJECT_REF` |
| `_CERT` | A certificate (PEM text) | No | `DATABASE_CA_CERT` |

Supabase's own key names (`SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`) end in `_KEY` and are kept as Supabase names them. The anon key is public; the service-role key is not.

## The registry

Every standard name. A value not listed here is named by the rules above and added to this table in the same pull request that first uses it.

### Read by GitHub Actions

| Name | Kind | Level | Read by | What it is |
| --- | --- | --- | --- | --- |
| `COBALT_PACKAGES_TOKEN` | Secret | Organization | `npm ci`, as `NODE_AUTH_TOKEN` | A token with `read:packages`, so `npm ci` can install `@q-labs/cobalt`. The built-in `GITHUB_TOKEN` cannot read another owner's packages |
| `NETLIFY_AUTH_TOKEN` | Secret | Organization | The deploy steps | Netlify personal access token |
| `NETLIFY_SITE_ID` | **Variable** | Repository | The deploy steps | The Netlify project ID. Not confidential |
| `SUPABASE_ACCESS_TOKEN` | Secret | Organization | The Supabase CLI in the release | Supabase personal access token, for deploying Edge Functions |
| `SUPABASE_PROJECT_REF` | Variable | Repository | The Supabase CLI in the release | The project's ref. Not confidential |
| `DIRECT_URL` | Secret | Environment `production` | The migrate step only | Database connection for migrations: Supabase **session pooler**, port 5432. See [Data](data.md#connection-strings) |
| `DATABASE_CA_CERT` | Variable | Repository | The migrate step | The database's root certificate, so TLS verifies the server. Public |
| `DATABASE_URL` | Secret | Repository, or the host | A running server or a scheduled job | Database connection at runtime: the **transaction pooler**, port 6543 |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Variables | Repository | The build | Public by design. Row-level security protects the data |
| `VITE_FLAG_<NAME>`, `PUBLIC_FLAG_<NAME>`, `FLAG_<NAME>` | Variables | Repository | The build, or a workflow's `if:` | Feature flags and switches. On only when `true` |
| `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM` | Secrets | Repository | A scheduled job that emails its owner | Where an operational alert goes. Secret because it is a person's address |
| `RESEND_API_KEY` | Secret | Repository | A scheduled job that emails its owner | A Resend API key with sending access only, limited to the tool's sending domain. Proposed with the [Tool](../blueprints/tool.md) blueprint (D35) |

`GITHUB_TOKEN` is created by GitHub for each run. Never create a secret with that name.

### Read by running code (Supabase Function secrets or the host)

These are never GitHub secrets: Actions never needs them. Each Supabase project holds its own.

| Name | What it is |
| --- | --- |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | Set by Supabase inside every Edge Function. Never set them by hand |
| `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, any `<VENDOR>_API_KEY` | A model provider's or other vendor's key |
| `<TASK>_PROVIDER`, `<TASK>_MODEL` | Which provider and model a task uses, so changing models is a settings change ([Agents](agents.md)). Optional: `<TASK>_FALLBACK_PROVIDER`, `<TASK>_FALLBACK_MODEL`, `<TASK>_TEMPERATURE`, `<TASK>_MAX_TOKENS` |
| `<PURPOSE>_SECRET` | A shared secret the app generated, checked by the function it protects |
| `APP_ORIGINS` | The origins a function accepts calls from |

## Which level, and what the plan allows

```mermaid
flowchart TD
    q1{"Do two or more repos<br/>use the same value?"} -->|yes| q2{"Are they all owned<br/>by the organization?"}
    q1 -->|no| q3{"Only the production<br/>deploy needs it?"}
    q2 -->|yes| q4{"Can every one of them<br/>see organization values?<br/>(table below)"}
    q2 -->|no| repo["Repository"]
    q4 -->|yes| org["Organization,<br/>shared with selected repos"]
    q4 -->|no| repo
    q3 -->|yes| env["Environment: production"]
    q3 -->|no| repo
```

What GitHub allows depends on who owns the repo and on the plan:

| Level | Available to | Limit |
| --- | --- | --- |
| Organization | Repos the organization owns | On GitHub Free, private repos cannot read organization secrets or variables. Public repos can. Private repos need a paid organization plan |
| Repository | Every repo | None |
| Personal account | — | There is no account-level store for Actions. A repo under a personal account sets every value itself |
| Environment | Jobs that name the environment | On GitHub Free, public repos only. Required reviewers on a private repo's environment need GitHub Enterprise |

Sources: GitHub's pages on [using secrets](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-secrets), the [secrets reference](https://docs.github.com/en/actions/reference/security/secrets) and [managing environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments), read through search excerpts on 2026-12-05; the pages themselves were not opened. Whether organization **variables** have the same Free-plan limit as secrets is not verified.

So a shared value reaches a repo from the organization only when the organization owns the repo and, for a private repo, pays for a plan that allows it. Everywhere else it stays a repository value, under the same name.

## Setting a value

1. Find the name in [the registry](#the-registry). If it is not there, name it by [the rules](#the-rules) and add it to the registry in the pull request that uses it.
2. Pick the level from the chart above.
3. Set it with the `gh` CLI (or under Settings → Secrets and variables → Actions):

   ```bash
   # organization, shared with named repos only
   gh secret set NETLIFY_AUTH_TOKEN --org <ORG> --visibility selected --repos <REPO-A>,<REPO-B>
   # repository
   gh variable set NETLIFY_SITE_ID --repo <OWNER>/<REPO>
   # environment
   gh secret set DIRECT_URL --repo <OWNER>/<REPO> --env production
   ```

   `gh secret set` reads the value from a prompt or from standard input. Never put it on the command line, where the shell history keeps it.
4. If the code reads it, add it to `.env.example` with a placeholder. List it in the README's Deployment section with its level.

## Moving a value to the organization

1. Set the organization value and add every repo that uses it to its selected repositories.
2. Delete each repo's own copy: `gh secret delete <NAME> --repo <OWNER>/<REPO>`. Until you do, the repo copy wins.
3. Re-run each repo's last deploy and check that it still works.

## Renaming a value

A rename breaks the deploy if the workflow changes before the new value exists. In this order:

1. Set the value under the new name, at its new level.
2. Merge the pull request that reads the new name.
3. Check the next run, then delete the old name.

## Checked by the conformance script

The `config-names` rule (required: decided by the owner, D30) reads every workflow and reports: a name that is not `UPPER_SNAKE_CASE`, a public (`VITE_`, `PUBLIC_`) or non-confidential (`_ID`, `_REF`) name stored as a secret, a confidential name stored as a variable, a switch named `*_ENABLED` instead of `FLAG_*`, a secret that takes the `FLAG_` prefix, and a known old name, with its replacement.
