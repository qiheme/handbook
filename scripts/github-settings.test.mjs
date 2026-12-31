// GitHub is a small in-memory fake that starts out matching the standard.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { differences, GENERAL, main, matches, REPOS, ruleset } from './github-settings.mjs'

const NAME = 'Q-Labs/Travel-OS'
const { checks } = REPOS[NAME]
const on = { status: 'enabled' }

/** @param overrides route -> [status, body] */
function fakeGitHub(overrides = {}, { isPrivate = false, writeStatus = 204 } = {}) {
  const writes = []
  const routes = {
    '': [200, {
      ...GENERAL,
      private: isPrivate,
      security_and_analysis: { secret_scanning: on, secret_scanning_push_protection: on },
    }],
    '/actions/permissions': [200, { enabled: true, allowed_actions: 'all' }],
    '/actions/permissions/workflow': [200, { default_workflow_permissions: 'read', can_approve_pull_request_reviews: false }],
    '/vulnerability-alerts': [204, null],
    '/automated-security-fixes': [200, { enabled: true }],
    '/labels?per_page=100': [200, [{ name: 'oversize' }, { name: 'owner-action' }, { name: 'dependencies' }]],
    '/dependabot/secrets/COBALT_PACKAGES_TOKEN': [200, {}],
    '/private-vulnerability-reporting': [200, { enabled: true }],
    '/rulesets': [200, [{ id: 7, name: 'main' }]],
    '/rulesets/7': [200, { id: 7, ...ruleset(checks) }],
    '/branches/main/protection': [404, null],
    ...overrides,
  }
  const gh = (method, path, body) => {
    if (method !== 'GET') {
      writes.push([method, path.replace(`repos/${NAME}`, ''), body])
      return { status: writeStatus, body: null }
    }
    const [status, answer] = routes[path.replace(/^repos\/[^/]+\/[^/]+/, '')]
    return { status, body: answer }
  }
  return { gh, writes }
}

const run = (argv, github) => {
  const lines = []
  const code = main(argv, { gh: github.gh, print: (line) => lines.push(line) })
  return { code, text: lines.join('\n') }
}

describe('matches', () => {
  it('ignores fields GitHub adds and the order of a list', () => {
    assert.ok(matches({ a: [1, { b: 2 }] }, { a: [{ b: 2, c: 3 }, 1], d: 4 }))
  })
  it('sees a missing, extra or different value', () => {
    assert.ok(!matches([1], [1, 2]))
    assert.ok(!matches([1], undefined))
    assert.ok(!matches({ a: 1 }, undefined))
    assert.ok(!matches({ a: 1 }, null))
    assert.ok(!matches({ a: 1 }, { a: 2 }))
  })
})

describe('differences', () => {
  it('finds nothing on a repo that matches', () => {
    assert.deepEqual(differences(NAME, REPOS[NAME], fakeGitHub().gh), [])
  })
  const repo = (change) => ({ '': [200, { ...GENERAL, private: false, ...change }] })
  const ON = { security_and_analysis: { secret_scanning: on, secret_scanning_push_protection: on } }

  for (const [title, overrides, what, method, route] of [
    ['a general setting', repo({ ...ON, has_wiki: true }), 'general: has_wiki', 'PATCH', ''],
    ['secret scanning off', repo({}), 'secret scanning', 'PATCH', ''],
    ['Actions limited', { '/actions/permissions': [200, { enabled: true, allowed_actions: 'local_only' }] }, 'actions: allowed_actions', 'PUT', '/actions/permissions'],
    ['a write token', { '/actions/permissions/workflow': [200, { default_workflow_permissions: 'write', can_approve_pull_request_reviews: false }] }, 'workflow token: default', 'PUT', '/actions/permissions/workflow'],
    ['alerts off', { '/vulnerability-alerts': [404, null] }, 'Dependabot alerts', 'PUT', '/vulnerability-alerts'],
    ['security updates off', { '/automated-security-fixes': [404, null] }, 'security updates', 'PUT', '/automated-security-fixes'],
    ['a missing label', { '/labels?per_page=100': [200, [{ name: 'oversize' }, { name: 'dependencies' }]] }, 'label: owner-action', 'POST', '/labels'],
    ['private reports off', { '/private-vulnerability-reporting': [200, { enabled: false }] }, 'private vulnerability', 'PUT', '/private-vulnerability-reporting'],
    ['no ruleset', { '/rulesets': [200, []] }, 'ruleset main: missing', 'POST', '/rulesets'],
    ['a ruleset missing a check', { '/rulesets/7': [200, ruleset(['check'])] }, 'ruleset main: differs', 'PUT', '/rulesets/7'],
  ]) {
    it(`finds ${title}, with the call that fixes it`, () => {
      const found = differences(NAME, REPOS[NAME], fakeGitHub(overrides).gh)
      assert.equal(found.length, 1)
      assert.ok(found[0].what.includes(what), found[0].what)
      assert.deepEqual(found[0].fix.slice(0, 2), [method, `repos/${NAME}${route}`])
    })
  }

  it('changes only the general settings that differ', () => {
    const [found] = differences(NAME, REPOS[NAME], fakeGitHub(repo({ ...ON, has_wiki: true })).gh)
    assert.deepEqual(found.fix[2], { has_wiki: false })
  })

  it('leaves a missing secret, paused updates and older branch protection to the owner', () => {
    const { gh } = fakeGitHub({
      '/dependabot/secrets/COBALT_PACKAGES_TOKEN': [404, null],
      '/branches/main/protection': [200, {}],
      '/automated-security-fixes': [200, { enabled: true, paused: true }],
    })
    const found = differences(NAME, REPOS[NAME], gh)
    assert.deepEqual(found.map((item) => item.fix), [undefined, undefined, undefined])
  })

  it('skips what GitHub Free does not offer on a private repo', () => {
    const { gh } = fakeGitHub(
      { '/rulesets': [403, null], '/private-vulnerability-reporting': [404, null] },
      { isPrivate: true },
    )
    assert.deepEqual(differences('Q-Labs/easy-finances', {}, gh), [])
  })
})

describe('main', () => {
  it('only reports without --apply', () => {
    const github = fakeGitHub({ '/vulnerability-alerts': [404, null] })
    const { code, text } = run([NAME], github)
    assert.equal(code, 1)
    assert.match(text, /differs: Dependabot alerts/)
    assert.deepEqual(github.writes, [])
  })

  it('fixes with --apply, and still lists what is left by hand', () => {
    const github = fakeGitHub({ '/vulnerability-alerts': [404, null], '/branches/main/protection': [200, {}] })
    const { code, text } = run([NAME, '--apply'], github)
    assert.equal(code, 1)
    assert.match(text, /fixed: Dependabot alerts/)
    assert.match(text, /by hand: older branch protection/)
    assert.deepEqual(github.writes, [['PUT', '/vulnerability-alerts', undefined]])
  })

  it('says so when a change is refused', () => {
    const github = fakeGitHub({ '/vulnerability-alerts': [404, null] }, { writeStatus: 403 })
    const { code, text } = run([NAME, '--apply'], github)
    assert.equal(code, 1)
    assert.match(text, /FAILED \(HTTP 403\)/)
  })

  it('a setting it cannot read is an error, never a pass', () => {
    const { code, text } = run([NAME], fakeGitHub({ '/actions/permissions': [403, null] }))
    assert.equal(code, 1)
    assert.match(text, /ERROR: cannot read \/actions\/permissions \(HTTP 403\)/)
    assert.match(run([NAME], fakeGitHub({ '': [404, null] })).text, /cannot read the repo/)
  })

  it('checks every repo when none is named', () => {
    const { code, text } = run([], fakeGitHub({}, { isPrivate: true }))
    assert.equal(code, 0)
    assert.equal(text.match(/ {2}ok/g).length, Object.keys(REPOS).length)
    assert.match(text, /Every setting matches/)
  })

  it('refuses a repo or flag it does not know', () => {
    assert.equal(run(['someone/else'], fakeGitHub()).code, 2)
    assert.equal(run(['--aply'], fakeGitHub()).code, 2)
  })
})
