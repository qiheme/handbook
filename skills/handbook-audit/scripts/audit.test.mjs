/**
 * Tests for the conformance script. Run with:
 *   node --test skills/handbook-audit/scripts/
 *
 * No dependencies: Node's built-in test runner, and repositories held in memory
 * (a Map of path to file contents) so nothing touches the disk.
 */
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  audit,
  declaredBlueprint,
  detectBlueprint,
  format,
  GUIDANCE,
  issueDrafts,
  main,
  majorOf,
  memoryRepo,
  readYaml,
  parseArgs,
  totalSize,
  readDeviations,
  summarize,
} from './audit.mjs'

const json = (value) => JSON.stringify(value, null, 2)

// No rule is Proposed today: the owner decided all of them (#21). The next
// proposal will be, so these tests mark a decided rule as proposed by hand to
// keep the path that never fails a run tested.
const propose = (result, ids) => {
  const checks = result.checks.map((c) => (ids.includes(c.id) ? { ...c, level: 'proposed' } : c))
  const summary = summarize(checks)
  return { ...result, checks, summary, ok: summary.fail === 0 }
}

const DEPENDABOT = `version: 2
registries:
  github-packages:
    type: npm-registry
updates:
  - directory: /
    package-ecosystem: npm
    registries:
      - github-packages
    groups:
      minor-and-patch:
        update-types:
          - minor # and
          - patch
    schedule:
      interval: weekly
    ignore:
      - dependency-name: node
        update-types: ["version-update:semver-major"]
  - package-ecosystem: "github-actions" # the workflows
    schedule:
      interval: weekly
    groups:
      actions:
        patterns: ['*']
`

const POINTER = '# Agent instructions\n\nRead [`CLAUDE.md`](CLAUDE.md) and follow it.\n'

const CI = `
jobs:
  check:
    steps:
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
      - run: npm ci
        env:
          NODE_AUTH_TOKEN: \${{ secrets.COBALT_PACKAGES_TOKEN }}
      - run: npm run lint
      - run: npm run typecheck
      - run: npm run test:coverage
      - run: npm run build
`

// Every kind of reference the config-names rule accepts: an organization
// secret, a repository variable, a public build variable, a feature flag, the
// token GitHub creates, and a job named "secrets" whose outputs are not secrets.
const RELEASE = `
name: Release & Deploy
env:
  NETLIFY_AUTH_TOKEN: \${{ secrets.NETLIFY_AUTH_TOKEN }}
  NETLIFY_SITE_ID: \${{ vars.NETLIFY_SITE_ID }}
  VITE_SUPABASE_URL: \${{ vars.VITE_SUPABASE_URL }}
  VITE_FLAG_TWEAKS: \${{ vars.VITE_FLAG_TWEAKS }}
  GH_TOKEN: \${{ secrets.GITHUB_TOKEN }}
  FROM_JOB: \${{ needs.secrets.outputs.ready }}
`

const VITEST = `export default { test: { coverage: { thresholds: { lines: 100, functions: 100, branches: 100, statements: 100 } } } }`

/** A web app that meets every rule, required and proposed. */
function conformingWebApp(overrides = {}) {
  const files = {
    'CLAUDE.md': '# CLAUDE.md\n',
    'AGENTS.md': POINTER,
    '.github/copilot-instructions.md': POINTER,
    'README.md': '# App\n',
    '.nvmrc': '24\n',
    '.npmrc': '@q-labs:registry=https://npm.pkg.github.com\n',
    '.gitignore': 'node_modules\n.env\n.env.*\n!.env.example\n',
    'package-lock.json': '{}',
    'package.json': json({
      type: 'module',
      engines: { node: '>=24' },
      scripts: {
        dev: 'vite',
        build: 'vite build',
        lint: 'eslint . --max-warnings 0',
        typecheck: 'tsc --noEmit',
        test: 'vitest run',
        'test:coverage': 'vitest run --coverage',
        'test:e2e': 'playwright test',
      },
      dependencies: { react: '^19.3.0', '@q-labs/cobalt': '^0.3.0' },
      devDependencies: {
        vite: '^8.3.4',
        vitest: '^5.0.3',
        eslint: '^10.12.0',
        tailwindcss: '^4.3.3',
      },
    }),
    'tsconfig.json':
      '{\n  // comments are allowed here\n  "compilerOptions": { "strict": true, },\n}\n',
    'eslint.config.js': 'export default []\n',
    'vitest.config.ts': VITEST,
    '.husky/pre-commit': 'npx lint-staged\n',
    '.husky/pre-push': 'npm run typecheck\nnpm run test:coverage\n',
    '.github/workflows/ci.yml': CI,
    '.github/workflows/deploy-preview.yml': 'name: Deploy Preview\n',
    '.github/workflows/release.yml': RELEASE,
    'netlify.toml': '[build]\n  publish = "dist"\n',
    '.github/pull_request_template.md': '## Summary\n',
    '.github/ISSUE_TEMPLATE/feature.yml': 'name: Feature\n',
    '.github/ISSUE_TEMPLATE/bug.yml': 'name: Bug\n',
    '.github/ISSUE_TEMPLATE/task.yml': 'name: Task\n',
    '.claude/skills/verify/SKILL.md': '---\nname: verify\n---\n',
    'e2e/quality.spec.ts': '// spec\n',
    'public/_headers': '/*\n  X-Content-Type-Options: nosniff\n',
    '.prettierrc.json': '{}',
    '.github/dependabot.yml': DEPENDABOT,
  }
  for (const [path, content] of Object.entries(overrides)) {
    if (content === null) delete files[path]
    else files[path] = content
  }
  return memoryRepo(files)
}

const filesOf = (repo) => repo.files
const statusOf = (result, id) => result.checks.find((c) => c.id === id)?.status
const withPackage = (change) => {
  const repo = conformingWebApp()
  const pkg = JSON.parse(repo.read('package.json'))
  change(pkg)
  return conformingWebApp({ 'package.json': json(pkg) })
}

describe('detectBlueprint', () => {
  const deps = (dependencies, extra = {}) =>
    memoryRepo({ 'package.json': json({ dependencies, ...extra }) })

  it('reads the blueprint from the dependencies', () => {
    assert.equal(detectBlueprint(deps({ astro: '^5.0.0' })), 'static-site')
    assert.equal(
      detectBlueprint(deps({ '@tanstack/react-start': '^1.0.0', react: '^19.0.0' })),
      'full-stack-app',
    )
    assert.equal(detectBlueprint(deps({ react: '^19.0.0', vite: '^8.0.0' })), 'web-app')
    assert.equal(detectBlueprint(deps({ react: '^16.0.0', 'react-scripts': '3.4.3' })), 'web-app')
    assert.equal(detectBlueprint(deps({ commander: '^12.0.0' })), 'cli')
  })

  it('treats a published package as a library, even when it uses React and Vite', () => {
    assert.equal(
      detectBlueprint(deps({ react: '^18.0.0', vite: '^6.0.0' }, { publishConfig: {} })),
      'library',
    )
    assert.equal(detectBlueprint(deps({ vite: '^6.0.0', '@changesets/cli': '^2.0.0' })), 'library')
  })

  it('falls back to shell, then unknown, when there is no package.json', () => {
    assert.equal(detectBlueprint(memoryRepo({ 'setup.sh': '#!/bin/bash\n' })), 'shell')
    assert.equal(detectBlueprint(memoryRepo({ 'README.md': '# x\n' })), 'unknown')
  })

  it('reports unknown when package.json is not valid JSON', () => {
    assert.equal(detectBlueprint(memoryRepo({ 'package.json': '{ nope' })), 'unknown')
  })
})

describe('readYaml', () => {
  it('reads keys, lists, quotes, comments and inline lists', () => {
    const text = '# top\r\n---\r\na: 1 # one\r\n"b":\n- x\n-\n  y: \'z z\'\n\nc: [p, "q"]\nd:\ne:\n    - - f: g\n        h: i\n'
    assert.deepEqual(readYaml(text), { a: '1', b: ['x', { y: 'z z' }], c: ['p', 'q'], d: null, e: [[{ f: 'g', h: 'i' }]] })
  })

  it('returns null for an empty file', () => {
    assert.equal(readYaml('# nothing\n'), null)
  })
})

describe('majorOf', () => {
  it('reads the major version out of a range', () => {
    assert.equal(majorOf('^8.3.4'), 8)
    assert.equal(majorOf('~19.0.0'), 19)
    assert.equal(majorOf('3.4.3'), 3)
    assert.equal(majorOf('>=18'), 18)
    assert.equal(majorOf('npm:@typescript/typescript6@^6.0.2'), 6)
  })

  it('returns null when there is no version to read', () => {
    assert.equal(majorOf('latest'), null)
    assert.equal(majorOf(undefined), null)
  })
})

describe('audit: a conforming web app', () => {
  const result = audit(conformingWebApp())

  it('wants no private registry in a repo that installs nothing from one', () => {
    const run = (config) =>
      audit(memoryRepo({ 'package.json': json({}), '.github/dependabot.yml': config })).checks.find((c) => c.id === 'dependabot')
    const defined = DEPENDABOT.replace('    registries:\n      - github-packages\n', '')
    assert.match(run(DEPENDABOT).detail, /private registry the repo does not use/)
    assert.match(run(defined).detail, /private registry the repo does not use/)
    assert.equal(run(defined.replace(/^registries:[^]*(?=^updates:)/m, '')).status, 'pass')
  })

  it('accepts a Dependabot entry with its keys in another order, or its defaults spelled out', () => {
    const groups = '    groups:\n      minor-and-patch:\n        update-types:\n          - minor # and\n          - patch\n'
    const config = DEPENDABOT.replace(groups, '').replace('  - directory: /\n', `${groups.replace('    ', '  - ')}    directory: /\n`)
    assert.match(config, /- groups:/)
    const all = DEPENDABOT.replace(/registries:\n      - github-packages/, 'registries: "*"')
    const explicit = DEPENDABOT.replace('        update', '        applies-to: version-updates\n        patterns: ["*"]\n        update')
    for (const text of [config, all, explicit]) {
      assert.equal(statusOf(audit(conformingWebApp({ '.github/dependabot.yml': text })), 'dependabot'), 'pass')
    }
  })

  it('detects the blueprint', () => {
    assert.equal(result.blueprint, 'web-app')
    assert.equal(result.blueprintSource, 'detected')
  })

  it('passes every check, required and proposed', () => {
    const failing = result.checks
      .filter((c) => c.status === 'fail')
      .map((c) => `${c.id}: ${c.detail}`)
    assert.deepEqual(failing, [])
    assert.equal(result.ok, true)
    // the only rules that do not apply to a web app are the shell ones
    assert.deepEqual(
      result.checks.filter((c) => c.status === 'na').map((c) => c.id),
      ['shell-tests', 'shell-ci'],
    )
  })

  it('gives every check a level, a title and a handbook page', () => {
    for (const check of result.checks) {
      assert.match(check.level, /^(required|proposed)$/, check.id)
      assert.ok(check.title.length > 0, check.id)
      assert.match(check.page, /^(standards|blueprints)\/[a-z-]+\.md$/, check.id)
    }
  })

  it('has no duplicate check ids', () => {
    const ids = result.checks.map((c) => c.id)
    assert.equal(new Set(ids).size, ids.length)
  })
})

describe('audit: each rule fails when it is broken', () => {
  /** [check id, what to change in the conforming repo, text the detail must contain] */
  const cases = [
    ['rulebook', { 'CLAUDE.md': null }, 'CLAUDE.md'],
    ['agent-pointers', { 'AGENTS.md': null }, 'AGENTS.md is missing'],
    [
      'agent-pointers',
      { '.github/copilot-instructions.md': '# Rules\n' + 'A rule.\n'.repeat(30) },
      'copy',
    ],
    ['agent-pointers', { 'AGENTS.md': '# Agents\n\nDo good work.\n' }, 'does not point'],
    ['readme', { 'README.md': null }, 'README.md'],
    ['node-pin', { '.nvmrc': '24.14.1\n' }, '24.14.1'],
    ['node-pin', { '.nvmrc': null }, 'missing'],
    ['lockfile', { 'package-lock.json': null }, 'package-lock.json'],
    ['lockfile', { 'yarn.lock': '' }, 'yarn.lock'],
    [
      'npmrc-no-token',
      { '.npmrc': '//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}\n' },
      '_authToken',
    ],
    ['env-ignored', { '.gitignore': 'node_modules\n' }, '.env'],
    ['env-ignored', { '.gitignore': null }, '.gitignore'],
    [
      'typescript-strict',
      { 'tsconfig.json': '{ "compilerOptions": { "strict": false } }' },
      'strict',
    ],
    ['typescript-strict', { 'tsconfig.json': null }, 'tsconfig'],
    ['eslint-flat', { 'eslint.config.js': null }, 'eslint.config'],
    ['eslint-flat', { '.eslintrc.cjs': 'module.exports = {}' }, '.eslintrc.cjs'],
    [
      'coverage-100',
      { 'vitest.config.ts': VITEST.replace('branches: 100', 'branches: 90') },
      'branches',
    ],
    ['coverage-100', { 'vitest.config.ts': null }, 'no Vitest'],
    ['hooks', { '.husky/pre-commit': null }, 'pre-commit'],
    ['hooks', { '.husky/pre-push': 'npm test\n' }, 'pre-push'],
    ['hooks', { '.husky/pre-push': null }, 'pre-push'],
    ['ci', { '.github/workflows/ci.yml': null }, 'ci.yml'],
    [
      'ci',
      { '.github/workflows/ci.yml': CI.replace('node-version-file: .nvmrc', 'node-version: 24') },
      'node-version-file',
    ],
    [
      'ci',
      { '.github/workflows/ci.yml': CI.replace('npm run test:coverage', 'npm test') },
      'test:coverage',
    ],
    [
      'ci-secret-name',
      { '.github/workflows/ci.yml': CI.replace('COBALT_PACKAGES_TOKEN', 'NPM_TOKEN') },
      'COBALT_PACKAGES_TOKEN',
    ],
    ['netlify-pipeline', { '.github/workflows/release.yml': null }, 'release.yml'],
    ['no-vercel', { 'vercel.json': '{}' }, 'vercel.json'],
    ['pr-template', { '.github/pull_request_template.md': null }, 'pull_request_template'],
    ['issue-forms', { '.github/ISSUE_TEMPLATE/task.yml': null }, 'task.yml'],
    ['verify-skill', { '.claude/skills/verify/SKILL.md': null }, 'verify'],
    ['quality-spec', { 'e2e/quality.spec.ts': null }, 'quality.spec.ts'],
    [
      'security-headers',
      { 'public/_headers': '/assets/*\n  Cache-Control: public\n' },
      'X-Content-Type-Options',
    ],
    ['security-headers', { 'public/_headers': null }, '_headers'],
    ['prettier', { '.prettierrc.json': null }, 'Prettier'],
    ['dependabot', { '.github/dependabot.yml': null }, 'dependabot.yml'],
    ['dependabot', { '.github/dependabot.yml': 'version: 2\nregistries:\n' }, 'no `npm` updates; no `github-actions` updates'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('groups:', 'x:') }, '`npm` updates are not grouped'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('weekly', 'daily') }, '`npm` updates are not weekly'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('- minor #', '- major #') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('- patch', '- patch\n          - major') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('          - patch', '      patch:\n        update-types:\n          - patch') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace(/groups:[^]*?schedule:/, 'groups:\n    schedule:') }, '`npm` updates are not grouped'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace(/        update-types:[^]*?    schedule:/, '    schedule:') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': `${DEPENDABOT}  - package-ecosystem: npm\n    directory: /web\n` }, '`npm` updates are not grouped; `npm` updates are not weekly'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('- github-packages', '- other') }, 'no registry'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace("['*']", '[actions/checkout]') }, 'not one group of every action'],
    // Another directory's sign-in does not help the root, which installs Cobalt.
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('    registries:', '    x:') + DEPENDABOT.match(/  - directory[^]*?(?=  - package)/)[0].replace('/', '/tools') }, 'no registry'],
    ['dependabot', { '.github/dependabot.yml': '# nothing yet\n' }, 'no `npm` updates'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('        update', '        applies-to: security-updates\n        update') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('update-types:', 'patterns:') }, 'not one group of minor and patch only'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace('    registries:', '    x:') }, 'no registry'],
    ['dependabot', { '.github/dependabot.yml': DEPENDABOT.replace(/^registries:/m, 'x:') }, 'no registry'],
    [
      'config-names',
      { '.github/workflows/release.yml': RELEASE.replace('vars.NETLIFY_SITE_ID', 'secrets.NETLIFY_SITE_ID') },
      '`secrets.NETLIFY_SITE_ID` is not confidential',
    ],
    [
      'config-names',
      { '.github/workflows/release.yml': RELEASE.replace('vars.VITE_SUPABASE_URL', 'secrets.VITE_SUPABASE_URL') },
      '`secrets.VITE_SUPABASE_URL` is not confidential',
    ],
    [
      'config-names',
      { '.github/workflows/migrate.yml': 'env:\n  DIRECT_URL: ${{ vars.DIRECT_URL }}\n' },
      '`vars.DIRECT_URL` is confidential',
    ],
    [
      'config-names',
      { '.github/workflows/scan.yml': "if: vars.SCAN_ENABLED == 'true'\n" },
      '`vars.SCAN_ENABLED` is a switch: name it `FLAG_SCAN`',
    ],
    [
      'config-names',
      { '.github/workflows/ci.yml': CI.replace('COBALT_PACKAGES_TOKEN', 'NPM_TOKEN') },
      '`secrets.NPM_TOKEN` is now `COBALT_PACKAGES_TOKEN`',
    ],
    [
      'config-names',
      { '.github/workflows/migrate.yaml': 'env:\n  DB: ${{ secrets.SUPABASE_DB_URL }}\n' },
      '`secrets.SUPABASE_DB_URL` is now `DIRECT_URL`',
    ],
    [
      'config-names',
      { '.github/workflows/scan.yml': 'env:\n  TO: ${{ secrets.FLAG_EMAIL_TO }}\n' },
      '`secrets.FLAG_EMAIL_TO` starts with `FLAG_`, which only a switch may',
    ],
    [
      'config-names',
      { '.github/workflows/site.yml': "if: vars.PUBLIC_SEARCH_ENABLED == 'true'\n" },
      '`vars.PUBLIC_SEARCH_ENABLED` is a switch: name it `PUBLIC_FLAG_SEARCH`',
    ],
    [
      'config-names',
      { '.github/workflows/app.yml': "if: vars.VITE_SEARCH_ENABLED == 'true'\n" },
      '`vars.VITE_SEARCH_ENABLED` is a switch: name it `VITE_FLAG_SEARCH`',
    ],
    [
      'config-names',
      { '.github/workflows/odd.yml': 'env:\n  X: ${{ secrets.netlifyToken }}\n' },
      '`secrets.netlifyToken` is not UPPER_SNAKE_CASE',
    ],
  ]

  for (const [id, overrides, expected] of cases) {
    it(`${id}: ${Object.keys(overrides).join(', ')}`, () => {
      const result = audit(conformingWebApp(overrides))
      const check = result.checks.find((c) => c.id === id)
      assert.equal(check.status, 'fail', check.detail)
      assert.ok(check.detail.includes(expected), `"${check.detail}" should mention "${expected}"`)
    })
  }

  it('accepts the other names a pointer file, a PR template and the spec can have', () => {
    const result = audit(
      conformingWebApp({
        '.github/copilot-instructions.md': null,
        '.github/pull_request_template.md': null,
        '.github/PULL_REQUEST_TEMPLATE.md': '## Summary\n',
        'e2e/quality.spec.ts': null,
        'tests/e2e/quality.spec.ts': '// spec\n',
        'tsconfig.json': '{ "extends": "astro/tsconfigs/strict" }',
        'eslint.config.js': null,
        'eslint.config.mjs': 'export default []\n',
      }),
    )
    for (const id of [
      'agent-pointers',
      'pr-template',
      'quality-spec',
      'typescript-strict',
      'eslint-flat',
    ]) {
      assert.equal(statusOf(result, id), 'pass', id)
    }
  })

  it('a repo with no .npmrc has no token to leak', () => {
    assert.equal(statusOf(audit(conformingWebApp({ '.npmrc': null })), 'npmrc-no-token'), 'pass')
  })

  it('finds strict mode in the tsconfig a project file refers to', () => {
    const result = audit(
      conformingWebApp({
        'tsconfig.json': '{ "files": [], "references": [{ "path": "./tsconfig.app.json" }] }',
        'tsconfig.app.json': '{ "compilerOptions": { "strict": true } }',
      }),
    )
    assert.equal(statusOf(result, 'typescript-strict'), 'pass')
  })

  it('reads the coverage thresholds from vite.config when there is no vitest.config', () => {
    const result = audit(conformingWebApp({ 'vitest.config.ts': null, 'vite.config.ts': VITEST }))
    assert.equal(statusOf(result, 'coverage-100'), 'pass')
  })
})

describe('audit: package.json rules', () => {
  it('engines', () => {
    const result = audit(withPackage((pkg) => (pkg.engines.node = '>=22.12.0')))
    assert.equal(statusOf(result, 'engines'), 'fail')
    assert.equal(statusOf(audit(withPackage((pkg) => delete pkg.engines)), 'engines'), 'fail')
  })

  it('es modules', () => {
    assert.equal(statusOf(audit(withPackage((pkg) => delete pkg.type)), 'esm'), 'fail')
  })

  it('script names', () => {
    const result = audit(withPackage((pkg) => delete pkg.scripts.typecheck))
    const check = result.checks.find((c) => c.id === 'scripts')
    assert.equal(check.status, 'fail')
    assert.ok(check.detail.includes('typecheck'))
    assert.equal(statusOf(audit(withPackage((pkg) => delete pkg.scripts)), 'scripts'), 'fail')
  })

  it('`test` is a single fast run, not a watch and not the coverage gate', () => {
    assert.equal(
      statusOf(
        audit(withPackage((pkg) => (pkg.scripts.test = 'vitest run --coverage'))),
        'test-script',
      ),
      'fail',
    )
    assert.equal(
      statusOf(audit(withPackage((pkg) => (pkg.scripts.test = 'vitest'))), 'test-script'),
      'fail',
    )
    assert.equal(
      statusOf(audit(withPackage((pkg) => delete pkg.scripts.test)), 'test-script'),
      'fail',
    )
  })

  it('Cobalt is installed', () => {
    const result = audit(withPackage((pkg) => delete pkg.dependencies['@q-labs/cobalt']))
    assert.equal(statusOf(result, 'cobalt'), 'fail')
    // with no Cobalt, there is no private registry to authenticate against
    assert.equal(
      statusOf(
        audit(withPackage((pkg) => delete pkg.dependencies['@q-labs/cobalt'])),
        'ci-secret-name',
      ),
      'pass',
    )
  })

  it('no Vercel adapter', () => {
    const result = audit(withPackage((pkg) => (pkg.dependencies['@astrojs/vercel'] = '^8.0.0')))
    assert.ok(result.checks.find((c) => c.id === 'no-vercel').detail.includes('@astrojs/vercel'))
  })

  it('framework versions two or more majors behind the baseline', () => {
    const behind = audit(withPackage((pkg) => (pkg.devDependencies.vitest = '^2.1.9')))
    const check = behind.checks.find((c) => c.id === 'versions')
    assert.equal(check.status, 'fail')
    assert.ok(check.detail.includes('vitest 2'))
    // one major behind is allowed
    assert.equal(
      statusOf(audit(withPackage((pkg) => (pkg.dependencies.react = '^18.3.1'))), 'versions'),
      'pass',
    )
  })
})

describe('audit: what counts and what does not', () => {
  it('a failed proposed rule is reported but does not fail the audit', () => {
    const result = propose(
      audit(conformingWebApp({ '.prettierrc.json': null, 'public/_headers': null })),
      ['prettier', 'security-headers'],
    )
    assert.equal(result.ok, true)
    assert.equal(result.summary.proposed, 2)
    assert.equal(result.summary.fail, 0)
  })

  it('summarize counts only required failures as failures', () => {
    const summary = summarize([
      { level: 'required', status: 'fail' },
      { level: 'proposed', status: 'fail' },
      { level: 'proposed', status: 'pass' },
      { level: 'required', status: 'deviation' },
      { level: 'required', status: 'na' },
    ])
    assert.deepEqual(summary, { pass: 1, fail: 1, proposed: 1, deviation: 1, na: 1 })
  })

  it('a failed required rule fails the audit', () => {
    const result = audit(conformingWebApp({ 'package-lock.json': null }))
    assert.equal(result.ok, false)
    assert.equal(result.summary.fail, 1)
  })

  it('the blueprint can be given instead of detected', () => {
    const result = audit(conformingWebApp(), { blueprint: 'static-site' })
    assert.equal(result.blueprint, 'static-site')
    assert.equal(result.blueprintSource, 'given')
  })

  it('a library is not asked for a deploy pipeline, Cobalt or page checks', () => {
    const repo = withPackage((pkg) => {
      pkg.publishConfig = { registry: 'https://npm.pkg.github.com' }
      delete pkg.dependencies['@q-labs/cobalt']
      delete pkg.scripts['test:e2e']
    })
    const result = audit(repo)
    assert.equal(result.blueprint, 'library')
    for (const id of ['netlify-pipeline', 'cobalt', 'quality-spec', 'security-headers']) {
      assert.equal(statusOf(result, id), 'na', id)
    }
    assert.equal(statusOf(result, 'scripts'), 'pass')
  })

  it('a shell repo is checked for its rulebook, a test entry point and CI only', () => {
    const bare = audit(memoryRepo({ 'setup.sh': '#!/bin/bash\n', 'README.md': '# x\n' }))
    assert.equal(bare.blueprint, 'shell')
    assert.equal(statusOf(bare, 'rulebook'), 'fail')
    assert.equal(statusOf(bare, 'shell-tests'), 'fail')
    assert.equal(statusOf(bare, 'shell-ci'), 'fail')
    assert.equal(statusOf(bare, 'node-pin'), 'na')

    const good = audit(
      memoryRepo({
        'setup.sh': '#!/bin/bash\n',
        'test.sh': 'shellcheck *.sh && bats tests\n',
        'README.md': '# x\n',
        'CLAUDE.md': '# rules\n',
        'AGENTS.md': POINTER,
        '.github/workflows/test.yml': 'name: test\n',
        '.github/pull_request_template.md': '## Summary\n',
        '.github/ISSUE_TEMPLATE/feature.yml': 'name: Feature\n',
        '.github/ISSUE_TEMPLATE/bug.yml': 'name: Bug\n',
        '.github/ISSUE_TEMPLATE/task.yml': 'name: Task\n',
      }),
    )
    assert.equal(good.ok, true, json(good.checks.filter((c) => c.status === 'fail')))
  })

  it('an unknown repo is still checked for the files every repo needs', () => {
    const result = audit(memoryRepo({ 'notes.txt': 'hi' }))
    assert.equal(result.blueprint, 'unknown')
    assert.equal(statusOf(result, 'rulebook'), 'fail')
    assert.equal(statusOf(result, 'readme'), 'fail')
  })
})

describe('audit: a rule is only as binding as its label in the handbook', () => {
  // Adopted, In use and owner-decided rules are required. Rules the handbook
  // marks Proposed are reported and never fail the audit, so installing the
  // audit cannot force a change the owner has not signed off. The owner
  // decided every proposed rule on 2026-12-05 (#21), so none is left.
  const PROPOSED = []

  // Each was proposed until #21, and fails a repo now.
  const DECIDED = [
    ['agent-pointers', () => conformingWebApp({ 'AGENTS.md': null })],
    ['node-pin', () => conformingWebApp({ '.nvmrc': '22\n' })],
    ['engines', () => withPackage((pkg) => (pkg.engines.node = '>=22'))],
    ['versions', () => withPackage((pkg) => (pkg.devDependencies.vitest = '^2.1.9'))],
    ['quality-spec', () => conformingWebApp({ 'e2e/quality.spec.ts': null })],
    ['security-headers', () => conformingWebApp({ 'public/_headers': null })],
    ['prettier', () => conformingWebApp({ '.prettierrc.json': null })],
    ['dependabot', () => conformingWebApp({ '.github/dependabot.yml': null })],
    [
      'config-names',
      () =>
        conformingWebApp({
          '.github/workflows/release.yml': RELEASE.replace('vars.NETLIFY_SITE_ID', 'secrets.NETLIFY_SITE_ID'),
        }),
    ],
  ]

  it('exactly the proposed rules are marked proposed', () => {
    const result = audit(conformingWebApp())
    const proposed = result.checks.filter((c) => c.level === 'proposed').map((c) => c.id)
    assert.deepEqual(proposed.sort(), [...PROPOSED].sort())
  })

  for (const [id, repo] of DECIDED) {
    it(`a repo that breaks \`${id}\` fails: the owner decided it`, () => {
      const result = audit(repo())
      assert.equal(statusOf(result, id), 'fail')
      assert.equal(result.checks.find((c) => c.id === id).level, 'required')
      assert.equal(result.ok, false)
    })
  }

  it('a repo without Cobalt fails when Dependabot names its registry (D11)', () => {
    const repo = withPackage((pkg) => delete pkg.dependencies['@q-labs/cobalt'])
    const check = audit(repo).checks.find((c) => c.id === 'dependabot')
    assert.equal(check.status, 'fail')
    assert.match(check.detail, /a private registry the repo does not use/)
  })

  it('a repo on another Node version, pinned exactly, fails the Node rules (D2)', () => {
    const repo = withPackage((pkg) => (pkg.engines.node = '22.12.0'))
    const result = audit(memoryRepo({ ...filesOf(repo), '.nvmrc': '22.12.0\n' }))
    assert.equal(result.ok, false)
    assert.equal(statusOf(result, 'node-pin'), 'fail')
    assert.equal(statusOf(result, 'engines'), 'fail')
    assert.equal(result.summary.fail, 2)
    assert.equal(result.summary.proposed, 0)
  })

  it('a repo still on Vercel fails: the host decision (D1) is made', () => {
    const result = audit(conformingWebApp({ 'vercel.json': '{}' }))
    assert.equal(statusOf(result, 'no-vercel'), 'fail')
    assert.equal(result.checks.find((c) => c.id === 'no-vercel').level, 'required')
    assert.equal(result.ok, false)
    assert.equal(result.summary.fail, 1)
  })
})

describe('deviations listed in CLAUDE.md', () => {
  const rulebook = (rows, { blueprint, heading = '## 6. Deviations from the standard' } = {}) =>
    [
      '# CLAUDE.md',
      '',
      blueprint
        ? `**Blueprint:** [${blueprint}](https://qiheme.github.io/handbook/#/blueprints/README)`
        : '',
      '',
      heading,
      '',
      'Where this repo differs, and why.',
      '',
      '| Rule | Standard | This repo | Reason | Tracking issue |',
      '| --- | --- | --- | --- | --- |',
      ...rows,
      '',
      '## 7. Environment gotchas',
      '',
      '| Rule | Note |',
      '| --- | --- |',
      '| `lockfile` | a table in another section is not a deviation |',
      '',
    ].join('\n')

  const NO_PIPELINE = { 'netlify.toml': null, '.github/workflows/release.yml': null }

  it('reads the rule id and the reason from each row of the Deviations table', () => {
    const repo = memoryRepo({
      'CLAUDE.md': rulebook([
        '| `netlify-pipeline` | Netlify | Not deployed yet | First deploy is tracked | #19 |',
        '| | Tailwind | Plain CSS | A deviation the script does not check | |',
        '| `cobalt` | Cobalt | None | | |',
      ]),
    })
    assert.deepEqual(readDeviations(repo), [
      { id: 'netlify-pipeline', reason: 'First deploy is tracked' },
      { id: 'cobalt', reason: '' },
    ])
  })

  it('finds nothing when there is no rulebook, no section, or no table', () => {
    assert.deepEqual(readDeviations(memoryRepo({})), [])
    assert.deepEqual(
      readDeviations(memoryRepo({ 'CLAUDE.md': '# Rules\n\nNo deviations here.\n' })),
      [],
    )
    assert.deepEqual(readDeviations(memoryRepo({ 'CLAUDE.md': '## Deviations\n\nNone.\n' })), [])
  })

  it('a table with no Reason column gives every row an empty reason', () => {
    const text = '## Deviations\n\n| Rule | Why |\n| --- | --- |\n| `cobalt` | because |\n'
    assert.deepEqual(readDeviations(memoryRepo({ 'CLAUDE.md': text })), [
      { id: 'cobalt', reason: '' },
    ])
  })

  it('a failed rule that is listed with a reason is an accepted deviation, and the audit passes', () => {
    const result = audit(
      conformingWebApp({
        ...NO_PIPELINE,
        'CLAUDE.md': rulebook([
          '| `netlify-pipeline` | Netlify | Not deployed yet | First deploy is tracked | #19 |',
        ]),
      }),
    )
    const check = result.checks.find((c) => c.id === 'netlify-pipeline')
    assert.equal(check.status, 'deviation')
    assert.equal(check.reason, 'First deploy is tracked')
    assert.ok(check.detail.includes('release.yml'))
    assert.equal(result.ok, true)
    assert.equal(result.summary.deviation, 1)
    assert.equal(result.summary.fail, 0)
    assert.equal(statusOf(result, 'deviations'), 'pass')
  })

  it('a proposed rule can be listed too', () => {
    const result = propose(
      audit(
        conformingWebApp({
          '.prettierrc.json': null,
          'CLAUDE.md': rulebook([
            '| `prettier` | Prettier | None | The formatter commit is scheduled | |',
          ]),
        }),
      ),
      ['prettier'],
    )
    assert.equal(statusOf(result, 'prettier'), 'deviation')
    assert.equal(result.summary.proposed, 0)
    assert.equal(result.ok, true)
  })

  it('a listed rule with no reason is not accepted', () => {
    const result = audit(
      conformingWebApp({
        ...NO_PIPELINE,
        'CLAUDE.md': rulebook(['| `netlify-pipeline` | Netlify | None |  | |']),
      }),
    )
    assert.equal(statusOf(result, 'netlify-pipeline'), 'fail')
    const check = result.checks.find((c) => c.id === 'deviations')
    assert.equal(check.status, 'fail')
    assert.ok(check.detail.includes('`netlify-pipeline` has no reason'))
    assert.equal(result.ok, false)
  })

  it('a rule id the script does not know fails, so a typo cannot hide a gap', () => {
    const result = audit(
      conformingWebApp({
        'CLAUDE.md': rulebook(['| `netlfy-pipeline` | Netlify | None | Typo | |']),
      }),
    )
    const check = result.checks.find((c) => c.id === 'deviations')
    assert.equal(check.status, 'fail')
    assert.ok(check.detail.includes('unknown rule `netlfy-pipeline`'))
  })

  it('a deviation that is no longer true must be removed', () => {
    const result = audit(
      conformingWebApp({
        'CLAUDE.md': rulebook(['| `cobalt` | Cobalt | None | We had a reason once | |']),
      }),
    )
    const check = result.checks.find((c) => c.id === 'deviations')
    assert.equal(check.status, 'fail')
    assert.ok(check.detail.includes('`cobalt` is listed but the rule is met'))
  })

  it('the check that validates the list cannot itself be listed', () => {
    const result = audit(
      conformingWebApp({ 'CLAUDE.md': rulebook(['| `deviations` | x | y | No thanks | |']) }),
    )
    assert.ok(
      result.checks.find((c) => c.id === 'deviations').detail.includes('unknown rule `deviations`'),
    )
  })

  it('the report shows the deviation and its reason, and counts it', () => {
    const result = audit(
      conformingWebApp({
        ...NO_PIPELINE,
        'CLAUDE.md': rulebook([
          '| `netlify-pipeline` | Netlify | Not deployed yet | First deploy is tracked | #19 |',
        ]),
      }),
    )
    const text = format(result, 'app')
    assert.match(text, /DEV\s+netlify-pipeline/)
    assert.match(text, /accepted: First deploy is tracked/)
    assert.match(text, /Meets every rule that was checked, with 1 accepted deviation/)

    const mixed = format(
      audit(
        conformingWebApp({
          ...NO_PIPELINE,
          'package-lock.json': null,
          'CLAUDE.md': rulebook(['| `netlify-pipeline` | Netlify | None | Tracked | |']),
        }),
      ),
      'app',
    )
    assert.match(mixed, /1 required rule not met, 0 proposed rules not met, 1 accepted deviation/)
    assert.ok(mixed.indexOf('FAIL') < mixed.indexOf('DEV'))
  })
})

describe('the blueprint a repo declares in CLAUDE.md', () => {
  const declare = (name) =>
    memoryRepo({ 'CLAUDE.md': `# x\n\n**Blueprint:** [${name}](https://qiheme.github.io/handbook/)\n` })

  it('is read from the Blueprint line', () => {
    assert.equal(declaredBlueprint(declare('Static site')), 'static-site')
    assert.equal(declaredBlueprint(declare('Web app')), 'web-app')
    assert.equal(declaredBlueprint(declare('Full-stack app')), 'full-stack-app')
    assert.equal(declaredBlueprint(declare('Library')), 'library')
    assert.equal(declaredBlueprint(declare('CLI and scripts')), 'cli')
    // A tool is a standalone Node CLI with a schedule: the CLI checks apply (D35).
    assert.equal(declaredBlueprint(declare('Tool')), 'cli')
  })

  it('is ignored when it is missing, still a template placeholder, or not a blueprint the script knows', () => {
    assert.equal(declaredBlueprint(memoryRepo({})), null)
    assert.equal(declaredBlueprint(memoryRepo({ 'CLAUDE.md': '# x\n' })), null)
    assert.equal(declaredBlueprint(declare('<Web app | Static site | Library>')), null)
    assert.equal(declaredBlueprint(declare('Functions')), null)
  })

  it('wins over detection, and loses to the command line', () => {
    const files = {
      ...filesOf(conformingWebApp()),
      'CLAUDE.md': '**Blueprint:** [Static site](https://x)\n',
    }
    const declared = audit(memoryRepo(files))
    assert.equal(declared.blueprint, 'static-site')
    assert.equal(declared.blueprintSource, 'declared')
    const given = audit(memoryRepo(files), { blueprint: 'library' })
    assert.equal(given.blueprint, 'library')
    assert.equal(given.blueprintSource, 'given')
  })
})

describe('issueDrafts: every finding becomes a tracked issue', () => {
  const TODAY = '2026-11-22'
  // two required rules not met, one proposed rule not met, one accepted deviation
  const repo = () =>
    conformingWebApp({
      'package-lock.json': null,
      '.husky/pre-push': 'npm test\n',
      '.prettierrc.json': null,
      'netlify.toml': null,
      'CLAUDE.md':
        '# CLAUDE.md\n\n## Deviations\n\n| Rule | Standard | This repo | Reason |\n| --- | --- | --- | --- |\n| `netlify-pipeline` | Netlify | Not deployed | First deploy is tracked |\n',
    })
  const drafts = () =>
    issueDrafts(propose(audit(repo()), ['prettier']), { name: 'my-app', today: TODAY })

  it('every rule has guidance: what to do, why it matters, and a size', () => {
    const ids = audit(conformingWebApp())
      .checks.map((c) => c.id)
      .filter((id) => id !== 'deviations')
    assert.deepEqual(Object.keys(GUIDANCE).sort(), [...ids].sort())
    for (const [id, guide] of Object.entries(GUIDANCE)) {
      assert.ok(guide.fix.length > 20, `${id} fix`)
      assert.ok(guide.why.length > 20, `${id} why`)
      assert.match(guide.size, /^(XS|S|M|L)$/, `${id} size`)
    }
  })

  it('drafts one issue per required rule that is not met, and none for the rest', () => {
    assert.deepEqual(
      drafts().findings.map((f) => f.rule),
      ['lockfile', 'hooks'],
    )
  })

  it('gives each issue a stable title that ends with the rule id, so a second audit can find it', () => {
    const [first] = drafts().findings
    assert.equal(
      first.title,
      '[Infra] Handbook audit: npm, with a committed package-lock.json (lockfile)',
    )
    assert.equal(drafts().findings[0].title, first.title)
  })

  it('writes each issue in the Task form: what, why now, done when, parent, effort', () => {
    const [issue] = drafts().findings
    const headings = issue.body.match(/^### .+$/gm)
    assert.deepEqual(headings, [
      '### What',
      '### Why now',
      '### Done when',
      '### Parent issue',
      '### Effort estimate',
    ])
    assert.ok(issue.body.includes(GUIDANCE.lockfile.fix))
    assert.ok(issue.body.includes('**Found:** package-lock.json is missing'))
    assert.ok(issue.body.includes(GUIDANCE.lockfile.why))
    assert.ok(issue.body.includes('standards/stack.md'))
    assert.ok(issue.body.includes('- [ ] The audit no longer reports `lockfile`'))
    assert.ok(issue.body.includes('{{parent}}'))
    assert.ok(issue.body.includes('XS - under 2 hours'))
    assert.ok(issue.body.includes('Audit rule: `lockfile`'))
  })

  it('drafts a parent issue that lists every finding, the proposals and the deviations', () => {
    const { parent } = drafts()
    assert.equal(
      parent.title,
      'Handbook audit: bring my-app up to the Engineering Handbook standard',
    )
    for (const heading of ['### What', '### Why now', '### Done when', '### Effort estimate']) {
      assert.ok(parent.body.includes(heading), heading)
    }
    assert.ok(parent.body.includes('Audited on 2026-11-22'))
    assert.ok(parent.body.includes('blueprint: web-app'))
    assert.ok(parent.body.includes('2 required rules'))
    assert.ok(parent.body.includes('| `lockfile` |'))
    assert.ok(parent.body.includes('| `hooks` |'))
    assert.ok(parent.body.includes('`prettier`'), 'the proposed rule is listed, not filed')
    assert.ok(parent.body.includes('`netlify-pipeline`: First deploy is tracked'))
    assert.ok(!parent.body.includes('| `prettier` |'))
  })

  it('sizes the parent from its findings', () => {
    assert.match(drafts().parent.body, /### Effort estimate\n\nS - half day/)
    const big = issueDrafts(
      audit(
        memoryRepo({
          'package.json': '{"dependencies":{"react":"^16.0.0","react-scripts":"3.4.3"}}',
        }),
      ),
      {
        name: 'old',
        today: TODAY,
      },
    )
    assert.match(big.parent.body, /### Effort estimate\n\nXL - needs scoping/)
  })

  it('says None when there are no proposals or deviations to list', () => {
    const { parent } = issueDrafts(audit(conformingWebApp({ 'package-lock.json': null })), {
      name: 'x',
      today: TODAY,
    })
    assert.match(parent.body, /### Proposed rules not yet met\n\nNone\./)
    assert.match(parent.body, /### Accepted deviations\n\nNone\./)
  })

  it('adds sizes up: two small tasks are not one small task', () => {
    assert.equal(totalSize(['XS']), 'XS')
    assert.equal(totalSize(['XS', 'XS']), 'S')
    assert.equal(totalSize(['S', 'S']), 'S')
    assert.equal(totalSize(['M', 'S']), 'M')
    assert.equal(totalSize(['L', 'S']), 'L')
    assert.equal(totalSize(['L', 'L']), 'XL')
  })

  it('drafts nothing when no required rule is unmet', () => {
    const clean = issueDrafts(propose(audit(conformingWebApp({ '.prettierrc.json': null })), ['prettier']), {
      name: 'x',
      today: TODAY,
    })
    assert.equal(clean.parent, null)
    assert.deepEqual(clean.findings, [])
  })

  it('--issues prints the drafts as JSON, with the date supplied from outside', () => {
    const out = []
    const code = main(['--issues'], {
      openRepo: () => repo(),
      print: (line) => out.push(line),
      name: () => 'my-app',
      today: () => TODAY,
    })
    const printed = JSON.parse(out.join('\n'))
    assert.equal(code, 1)
    // Prettier is decided, so the command line files it too
    assert.deepEqual(
      printed.findings.map((f) => f.rule),
      ['lockfile', 'hooks', 'prettier'],
    )
    assert.ok(printed.parent.body.includes('Audited on 2026-11-22'))
  })
})

describe('format', () => {
  it('lists failures first, each with the page that states the rule', () => {
    const text = format(
      propose(audit(conformingWebApp({ 'package-lock.json': null, '.prettierrc.json': null })), [
        'prettier',
      ]),
      'my-app',
    )
    assert.match(text, /Handbook audit: my-app/)
    assert.match(text, /Blueprint: web-app \(detected\)/)
    assert.match(text, /FAIL\s+lockfile/)
    assert.match(text, /standards\/stack\.md/)
    assert.match(text, /TODO\s+prettier/)
    assert.ok(text.indexOf('FAIL') < text.indexOf('TODO'))
    assert.match(text, /1 required rule not met, 1 proposed rule not met/)
  })

  it('says so when everything passes, and can list the passes', () => {
    const result = audit(conformingWebApp())
    assert.match(format(result, 'x'), /Meets every rule that was checked/)
    assert.doesNotMatch(format(result, 'x'), /PASS/)
    assert.match(format(result, 'x', { all: true }), /PASS\s+rulebook/)
  })
})

describe('parseArgs and main', () => {
  it('parses a path, a blueprint and the flags', () => {
    assert.deepEqual(parseArgs(['../app', '--json', '--blueprint', 'library', '--all']), {
      path: '../app',
      json: true,
      issues: false,
      all: true,
      blueprint: 'library',
      help: false,
    })
    assert.deepEqual(parseArgs([]), {
      path: '.',
      json: false,
      issues: false,
      all: false,
      blueprint: undefined,
      help: false,
    })
    assert.equal(parseArgs(['--help']).help, true)
    assert.equal(parseArgs(['--issues']).issues, true)
  })

  const run = (argv, repo) => {
    const out = []
    const code = main(argv, {
      openRepo: () => repo,
      print: (line) => out.push(line),
      name: () => 'app',
    })
    return { code, text: out.join('\n') }
  }

  it('exits 0 when the required rules are met and 1 when they are not', () => {
    assert.equal(run([], conformingWebApp()).code, 0)
    assert.equal(run([], conformingWebApp({ 'CLAUDE.md': null })).code, 1)
  })

  it('prints JSON on request', () => {
    const { code, text } = run(['--json'], conformingWebApp())
    assert.equal(code, 0)
    assert.equal(JSON.parse(text).blueprint, 'web-app')
  })

  it('prints usage for --help, and rejects a blueprint it does not know', () => {
    assert.match(run(['--help'], conformingWebApp()).text, /Usage:/)
    const bad = run(['--blueprint', 'spaceship'], conformingWebApp())
    assert.equal(bad.code, 2)
    assert.match(bad.text, /Unknown blueprint/)
  })
})

describe('memoryRepo', () => {
  it('answers exists, read and list like a folder would', () => {
    const repo = memoryRepo({ 'a/b.txt': 'x', 'a/c/d.txt': 'y', 'e.txt': 'z' })
    assert.equal(repo.exists('a/b.txt'), true)
    assert.equal(repo.exists('a'), true)
    assert.equal(repo.exists('nope'), false)
    assert.equal(repo.read('a/b.txt'), 'x')
    assert.equal(repo.read('nope'), null)
    assert.deepEqual(repo.list('a'), ['b.txt', 'c'])
    assert.deepEqual(repo.list(''), ['a', 'e.txt'])
    assert.deepEqual(repo.list('nope'), [])
  })
})

describe('config-names', () => {
  const check = (overrides) =>
    audit(conformingWebApp(overrides)).checks.find((c) => c.id === 'config-names')

  it('passes a repo with no workflows', () => {
    const repo = conformingWebApp()
    const files = Object.fromEntries(
      Object.entries(filesOf(repo)).filter(([path]) => !path.startsWith('.github/workflows/')),
    )
    const result = audit(memoryRepo(files)).checks.find((c) => c.id === 'config-names')
    assert.equal(result.status, 'pass')
    assert.equal(result.detail, 'no workflows')
  })

  it('ignores files in the workflows folder that are not workflows', () => {
    assert.equal(check({ '.github/workflows/README.md': 'secrets.bad_name' }).status, 'pass')
  })

  it('reports each name once, however often it is used, and every name that is wrong', () => {
    const twice = 'a: ${{ secrets.NPM_TOKEN }}\nb: ${{ secrets.NPM_TOKEN }}\nc: ${{ vars.X_ENABLED }}\n'
    const result = check({ '.github/workflows/a.yml': twice, '.github/workflows/b.yml': twice })
    assert.equal(result.status, 'fail')
    assert.equal(
      result.detail,
      '`secrets.NPM_TOKEN` is now `COBALT_PACKAGES_TOKEN`; `vars.X_ENABLED` is a switch: name it `FLAG_X`',
    )
  })

  it('accepts a public flag stored as a variable and a confidential value stored as a secret', () => {
    const ok = 'a: ${{ vars.PUBLIC_FLAG_VELVET }}\nb: ${{ secrets.DIRECT_URL }}\nc: ${{ vars.DATABASE_CA_CERT }}\n'
    assert.equal(check({ '.github/workflows/ok.yml': ok }).status, 'pass')
  })
})
