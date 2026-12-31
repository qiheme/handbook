#!/usr/bin/env node
/**
 * Compares each repo's GitHub settings with standards/github-settings.md and,
 * with --apply, changes what differs.
 *
 *   node scripts/github-settings.mjs [owner/repo ...] [--apply]
 *
 * Needs the `gh` CLI, signed in as an admin of the repos. It never deletes
 * anything: older branch protection and a missing secret are listed "by hand".
 * Exit code: 0 when all match, 1 when one differs or cannot be read, 2 on a bad argument.
 */
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

/**
 * The active repos. `checks`: the CI jobs `main` requires, by the name GitHub
 * shows (public repos only: GitHub Free has no rulesets on private ones).
 * `cobalt`: installs @q-labs/cobalt, so Dependabot needs its token.
 */
export const REPOS = {
  'qiheme/handbook': { checks: ['Links and workflows'] },
  'qiheme/portfolio': { checks: ['Lint, types, tests, build', 'Handbook conformance'], cobalt: true },
  'Q-Labs/cobalt': { checks: ['Test & Coverage', 'Storybook Build', 'Version Check'] },
  'Q-Labs/Travel-OS': { checks: ['check', 'Migrations', 'playwright'], cobalt: true },
  'Q-Labs/cloud129-site': { cobalt: true },
  'Q-Labs/easy-finances': {},
  'Q-Labs/wish-list': { cobalt: true },
  'qiheme/dragonlily-splash': {},
  'qiheme/job-search-finder': {},
  'qiheme/setup-scripts': {},
}

export const GENERAL = {
  default_branch: 'main',
  has_issues: true,
  has_wiki: false,
  has_discussions: false,
  allow_squash_merge: true,
  allow_merge_commit: false,
  allow_rebase_merge: false,
  squash_merge_commit_title: 'PR_TITLE',
  squash_merge_commit_message: 'COMMIT_MESSAGES',
  allow_update_branch: true,
  allow_auto_merge: false,
  delete_branch_on_merge: true,
}

const ACTIONS = { enabled: true, allowed_actions: 'all' }
const TOKEN = { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false }
const SCANNING = {
  secret_scanning: { status: 'enabled' },
  secret_scanning_push_protection: { status: 'enabled' },
}
const LABELS = {
  oversize: 'Allowed over the pull request size limit',
  'owner-action': 'Only the owner can do this',
  dependencies: 'Dependency updates',
}

/** The ruleset on `main` that requires these CI jobs. */
export function ruleset(checks) {
  return {
    name: 'main',
    target: 'branch',
    enforcement: 'active',
    bypass_actors: [],
    conditions: { ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] } },
    rules: [
      { type: 'deletion' },
      { type: 'non_fast_forward' },
      {
        type: 'pull_request',
        parameters: {
          allowed_merge_methods: ['squash'],
          required_approving_review_count: 0,
          dismiss_stale_reviews_on_push: false,
          require_code_owner_review: false,
          require_last_push_approval: false,
          required_review_thread_resolution: false,
        },
      },
      {
        type: 'required_status_checks',
        parameters: {
          strict_required_status_checks_policy: true,
          do_not_enforce_on_create: false,
          // 15368 is GitHub Actions: no other app can report the check as passed.
          required_status_checks: checks.map((context) => ({ context, integration_id: 15368 })),
        },
      },
    ],
  }
}

/** Is everything in `want` also in `have`? GitHub adds fields; those are ignored. Lists match in any order, with nothing extra. */
export function matches(want, have) {
  if (Array.isArray(want)) {
    const same = Array.isArray(have) && want.length === have.length
    return same && want.every((item) => have.some((other) => matches(item, other)))
  }
  if (typeof want === 'object') {
    return Object.entries(want).every(([key, value]) => matches(value, have?.[key]))
  }
  return want === have
}

/**
 * Everything on one repo that differs from the standard.
 *
 * @param gh (method, path, body?) -> { status, body }
 * @returns {{ what: string, fix?: [string, string, object?] }[]} no `fix` means by hand
 */
export function differences(name, { checks = [], cobalt = false }, gh) {
  const base = `repos/${name}`
  const found = []
  const read = (route, allowed = []) => {
    const { status, body } = gh('GET', `${base}${route}`)
    if (status !== 200 && !allowed.includes(status)) {
      throw new Error(`cannot read ${route || 'the repo'} (HTTP ${status})`)
    }
    return { status, body }
  }
  const compare = (label, want, have, method, route) => {
    const wrong = Object.keys(want).filter((key) => !matches(want[key], have?.[key]))
    if (wrong.length === 0) return
    const patch = Object.fromEntries(wrong.map((key) => [key, want[key]]))
    found.push({
      what: `${label}: ${wrong.join(', ')}`,
      fix: [method, `${base}${route}`, method === 'PATCH' ? patch : want],
    })
  }

  const repo = read('').body
  compare('general', GENERAL, repo, 'PATCH', '')
  compare('actions', ACTIONS, read('/actions/permissions').body, 'PUT', '/actions/permissions')
  const workflow = '/actions/permissions/workflow'
  compare('workflow token', TOKEN, read(workflow).body, 'PUT', workflow)

  if (read('/vulnerability-alerts', [204, 404]).status === 404) {
    found.push({ what: 'Dependabot alerts: off', fix: ['PUT', `${base}/vulnerability-alerts`] })
  }
  const updates = read('/automated-security-fixes', [404]).body
  if (updates?.enabled !== true) {
    found.push({ what: 'Dependabot security updates: off', fix: ['PUT', `${base}/automated-security-fixes`] })
  } else if (updates.paused) {
    found.push({ what: 'Dependabot security updates: paused, resume them on GitHub' })
  }

  const labels = read('/labels?per_page=100').body.map((label) => label.name)
  for (const [label, description] of Object.entries(LABELS)) {
    if (labels.includes(label)) continue
    const fix = ['POST', `${base}/labels`, { name: label, description }]
    found.push({ what: `label: ${label}`, fix })
  }

  if (cobalt && read('/dependabot/secrets/COBALT_PACKAGES_TOKEN', [404]).status === 404) {
    found.push({ what: 'Dependabot secret COBALT_PACKAGES_TOKEN is not set on the repo' })
  }

  if (!repo.private) {
    if (!matches(SCANNING, repo.security_and_analysis)) {
      const fix = ['PATCH', base, { security_and_analysis: SCANNING }]
      found.push({ what: 'secret scanning and push protection: off', fix })
    }
    if (read('/private-vulnerability-reporting').body.enabled !== true) {
      const fix = ['PUT', `${base}/private-vulnerability-reporting`]
      found.push({ what: 'private vulnerability reporting: off', fix })
    }
    const existing = read('/rulesets').body.find((rule) => rule.name === 'main')
    const want = ruleset(checks)
    if (!existing) {
      found.push({ what: 'ruleset main: missing', fix: ['POST', `${base}/rulesets`, want] })
    } else if (!matches(want, read(`/rulesets/${existing.id}`).body)) {
      const fix = ['PUT', `${base}/rulesets/${existing.id}`, want]
      found.push({ what: 'ruleset main: differs', fix })
    }
    if (read('/branches/main/protection', [404]).status === 200) {
      found.push({ what: 'older branch protection on main: delete it once the ruleset is active' })
    }
  }
  return found
}

const USAGE = 'node scripts/github-settings.mjs [owner/repo ...] [--apply]'

export function main(argv, io) {
  const apply = argv.includes('--apply')
  const names = argv.filter((arg) => arg !== '--apply')
  const unknown = names.find((name) => !(name in REPOS))
  if (unknown) {
    io.print(`Unknown argument "${unknown}".\n${USAGE}\nRepos: ${Object.keys(REPOS).join(', ')}`)
    return 2
  }
  let left = 0
  for (const name of names.length > 0 ? names : Object.keys(REPOS)) {
    io.print(name)
    try {
      const found = differences(name, REPOS[name], io.gh)
      if (found.length === 0) io.print('  ok')
      for (const { what, fix } of found) {
        const status = apply && fix ? io.gh(...fix).status : undefined
        const done = status >= 200 && status < 300
        if (!done) left += 1
        const label = done ? 'fixed' : status ? `FAILED (HTTP ${status})` : fix ? 'differs' : 'by hand'
        io.print(`  ${label}: ${what}`)
      }
    } catch (error) {
      left += 1
      io.print(`  ERROR: ${error.message}`)
    }
  }
  io.print(left === 0 ? '\nEvery setting matches.' : `\n${left} left.`)
  return left === 0 ? 0 : 1
}

/* node:coverage disable */
/** Runs `gh api -i`, whose first line is the HTTP status. */
function gh(method, route, body) {
  const args = ['api', '-i', '-X', method, route, ...(body ? ['--input', '-'] : [])]
  const run = spawnSync('gh', args, { input: body && JSON.stringify(body), encoding: 'utf8' })
  if (run.error) throw run.error
  const status = Number(/^HTTP\/\S+ (\d+)/.exec(run.stdout)?.[1])
  if (!status) throw new Error(run.stderr.trim())
  const text = run.stdout.split(/\r?\n\r?\n/).slice(1).join('\n\n').trim()
  return { status, body: text ? JSON.parse(text) : null }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2), { gh, print: (line) => console.log(line) })
}
/* node:coverage enable */
