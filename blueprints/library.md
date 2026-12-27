# Blueprint: Library

For code that other repos install: a component library, design tokens, shared utilities. It is versioned and published, not deployed.

**Reference repo:** `cobalt` (`@q-labs/cobalt`).

## The stack

| Layer | Choice | Status |
| --- | --- | --- |
| Build | Vite library mode: ESM and CommonJS output, type declarations from `vite-plugin-dts` | In use (one repo) |
| Language | TypeScript strict | In use (one repo) |
| Styles (UI libraries) | CSS Modules. Every value is a design token | In use (one repo) |
| Unit tests | Vitest + Testing Library + user-event, jsdom, 100% | In use (one repo) |
| Explorer and visual review | Storybook, with `play` functions as interaction tests | In use (one repo) |
| Code documentation | JSDoc on every export in `src/`, enforced by `eslint-plugin-jsdoc` | Decided by the owner ([D27](../decisions.md)). The reference repo has it on few exports so far |
| Lint | ESLint flat config | Proposed. The reference repo has no linter yet |
| Versioning | Changesets | In use (one repo) |
| Registry | GitHub Packages, scope `@q-labs` | In use (one repo) |
| Docs host | Storybook on GitHub Pages | In use (one repo) |
| Peer dependencies | React and React DOM as `peerDependencies` (`>=18`), never `dependencies` | In use (one repo) |

## Folder layout

```
src/
  tokens/        CSS custom properties: primitives and semantic tokens
  typography/    Display, Heading, Body, Label, Mono
  atoms/         Button, Badge, Input, …
  molecules/
  organisms/
  templates/
  provider/      Injects tokens, sets data-theme
  index.ts       The public surface
scripts/         Export-map generation, CSS bundling
.changeset/      Changesets configuration. Notes are applied in the PR, so none are left here
.storybook/
examples/        A runnable consumer that proves the package works when installed
```

## A component is five files

```
atoms/MyComponent/
  MyComponent.tsx          implementation
  MyComponent.module.css   styles
  MyComponent.test.tsx     unit and interaction tests
  MyComponent.stories.tsx  one story per variant
  index.ts                 re-export
```

Then export it from the level's `index.ts` and from `src/index.ts`. The export map in `package.json` is generated; a pre-build check fails if it is stale.

## Three commits per component

Libraries hold the strictest form of the [workflow](../standards/workflow.md).

| Commit | Contains | Message |
| --- | --- | --- |
| Red | The test and the stories. The component does not exist, so the tests fail | `test(MyComponent): red — tests before implementation (#123)` |
| Green | The minimum implementation and styles that pass | `feat(MyComponent): green — minimal passing implementation (#123)` |
| Refactor | Clean-up. Tests still pass | `refactor(MyComponent): clean up implementation (#123)` |

## Rules for this blueprint

| Rule | Why |
| --- | --- |
| **CSS Modules only.** No Tailwind, no inline styles, no CSS-in-JS | A library must not force a styling tool on the apps that use it |
| **Tokens only.** `var(--accent-default)`, never `#2563EB` | Themes work by swapping tokens |
| **Every export has a JSDoc comment**: what it does, and why when that is not obvious. No types in it | The comments ship in the type declarations, so every app sees them on hover |
| **Dark is the default; light is `[data-theme="light"]`** | |
| **Components are presentational where possible**: no hooks, state or browser APIs unless the component needs them | They then render to plain HTML in Astro with no JavaScript |
| **Every variant prop is exercised in a test, and has a story** | |
| **Every PR that changes shipped files bumps the version itself**, with Changesets. CI compares it with the base branch | Merging publishes, so a PR without a bump would ship nothing |
| **A breaking change is announced, and from 1.0.0 it is a last resort.** See [Breaking changes](#breaking-changes) | Consumers upgrade late, or not at all, when upgrades hurt |
| **Ship a full stylesheet and per-component entry points** | Apps choose between one import and the smallest bundle |
| **Never hand-edit generated sections** of the README or the export map | A workflow rewrites them |

## Versioning

| Bump | When |
| --- | --- |
| patch | Bug fixes and internal refactors. An app sees no change apart from the bug being gone |
| minor | New components or props, and any visible style change, accessibility fixes included. In beta (0.x), breaking changes too |
| major | Breaking changes, from 1.0.0 on |

### Breaking changes

Decided by the owner ([D41](../decisions.md)).

**A change is breaking if an app that upgrades without changing its own code stops compiling, loses a function, or needs layout fixes.** Removed or renamed exports, props and tokens are breaking. So is a new default that hides or moves something people use.

**A library is in beta until 1.0.0.** Its design is still settling, so breaking changes are fine as long as they are announced. From 1.0.0 the rules get strict. A beta library says so in its README.

| | Beta (0.x) | From 1.0.0 |
| --- | --- | --- |
| Is a breaking change allowed? | Yes, when it makes the library better | Only when a new prop with the old default cannot do the job |
| Version bump | Minor | Major |
| Changelog entry | Starts with "Breaking:", says who is affected and what to change | The same |
| Removing an export, prop or token | Allowed at once | Mark it `@deprecated`, name its replacement, and keep it for at least one minor release first |

Two rules hold in both stages:

1. **A breaking change is never a patch.** `^` ranges install patches without asking. In beta they do not cross a minor version, so an app has to choose the upgrade.
2. **A visible style change is at least a minor, even when it fixes accessibility.** Colours, sizes and breakpoints can upset an app's own layout.

## Release pipeline

```mermaid
flowchart LR
    pr["PR bumps its own version<br/><i>npx changeset, then apply it:<br/>package.json, CHANGELOG</i>"] --> check{"Version check<br/>in CI"}
    check -->|"missing or taken"| pr
    check -->|"newer than main"| main["Merge to main"]
    main --> pub["Workflow publishes to GitHub Packages,<br/>tags it, creates the GitHub Release"]
    main --> sb["Storybook rebuilt<br/>and deployed to Pages"]
```

There is no separate version PR. In use (one repo): `cobalt`. A PR that ships nothing (docs, CI, tests, stories) keeps the version, and merging it publishes nothing. When another release merges first, the version is taken: merge `main` and bump again.

CI on every PR: the version check, typecheck, tests with coverage, the library build, and the Storybook build. A broken Storybook fails the PR.

## Consuming a library

In the consuming repo:

1. `.npmrc` (committed): `@q-labs:registry=https://npm.pkg.github.com`
2. A token with `read:packages` in the user-level `~/.npmrc`, and as `COBALT_PACKAGES_TOKEN` in CI.
3. `npm install @q-labs/cobalt`

See [UI and Cobalt](../standards/ui.md).

## After a release

Consumers do not update themselves. When a library ships a minor or major version, open a Task in each consuming repo (or let Dependabot do it, once adopted). Three apps are on two different Cobalt versions today.

## Non-UI libraries

A shared utilities or config package follows the same blueprint without Storybook, CSS and the component rules: Vite library mode, Vitest at 100%, Changesets, GitHub Packages. Create one only when two repos already contain the same code. Copying once is cheaper than a package.
