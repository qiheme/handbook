# Modern web platform

Before building a front-end feature, an agent looks up how today's web platform does it, using Google Chrome's **Modern Web Guidance**. It does not build from memory.

The [Front-end checklist](frontend-checklist.md) says what "done" means. This page says which platform feature to build it with. The two work together: the guidance tells you how to build, and the checklist reviews the result.

**Status: Decided by the owner** ([D37 and D38](../decisions.md), 2026-12-18). New work follows this page. Where each repo stands: [Adoption](../adoption.md).

## Why

An agent writes the web platform it learned in training. The platform has moved on since then. Native dialogs, popovers, container queries and `:user-invalid` now do jobs that used to need a library or custom JavaScript. Code written from memory is bigger, slower and less accessible than it needs to be. The guidance is current, it is maintained by the browser's own team, and it gives each feature's browser support and fallback.

## What it is

| | |
| --- | --- |
| Source | [`GoogleChrome/modern-web-guidance`](https://github.com/GoogleChrome/modern-web-guidance), published to npm as `modern-web-guidance`. Docs at [developer.chrome.com/docs/modern-web-guidance](https://developer.chrome.com/docs/modern-web-guidance) |
| Licence | Apache-2.0 |
| Size | 216 guides. Some cover a single job (`dialog`, `optimize-image-priority`). Others cover a whole topic (`html`, `css`, `performance`, `security`, `accessibility`, `forms`) |
| How an agent uses it | A skill that runs the CLI: `search "<what you are building>"`, then `retrieve "<id>"` for the full guide |
| Needs | Node 22 or later, and the npm registry. No other network host |

Checked on 2026-12-18 against version 1.0.5. The CLI ran in a cloud session with only the npm registry allowed. The 14 topic guides were read to write the rules on this page.

## Browser support policy

**Decided by the owner ([D37](../decisions.md)).** The policy uses Baseline, the shared yardstick for when every major browser supports a feature.

| Baseline status | Our rule |
| --- | --- |
| **Widely available**: supported in every major browser for 30 months | Use it freely. No fallback |
| **Newly available**: supported in every major browser, but for less than 30 months | Use it only behind feature detection, with a fallback that still works. The guide for the feature names the fallback |
| **Limited availability**: missing in one or more major browsers | Never for core functionality. An optional enhancement is fine if the page works without it |

Each repo with an interface states the policy in its `CLAUDE.md`, in one line, so its agents apply it without asking:

```markdown
**Browser support:** Baseline Widely available with no fallback. Newly available only behind feature detection with a working fallback. Nothing outside Baseline in core functionality.
```

**Why:** without a written policy the skill has to guess, and the choice drifts from one pull request to the next. Baseline is the yardstick each guide already reports. The end-to-end matrix decided in [O7](../decisions.md) (Chromium, plus WebKit on public sites) is how a repo proves the policy holds.

## How agents use it

**Decided by the owner ([D38](../decisions.md)).** Every repo with an interface installs the skill and pins it, like any other vendor skill ([Agents](agents.md#skills)):

```bash
npx skills add GoogleChrome/modern-web-guidance --agent claude-code --skill modern-web-guidance --copy
```

Keep `--skill`: without it the command also installs `chrome-extensions`. The install adds about 220 files (2.2 MB) to `.claude/skills/modern-web-guidance/` and pins them in `skills-lock.json`. Then keep the repo's own tools away from those files:

| If the repo has | Do | Why |
| --- | --- | --- |
| Tailwind v4 | Add `@source not '../../.claude';` to the CSS entry, after its `@import` lines. The path is relative to that file. The kit's [`app.css`](../kit/ui/app.css) has it | Tailwind reads every file git does not ignore. The guides are full of example markup, so their class names end up in the production CSS. With the line, the CSS is the same size as without the skill (checked in three builds on 2026-12-22) |
| Prettier | Add `.claude/skills/modern-web-guidance/` and `skills-lock.json` to `.prettierignore` | The files are vendored. Formatting them makes every later update a conflict |

On a pull request that adds or changes UI:

1. **Search before writing.** Run `search` with what you are building ("modal dialog", "lazy-load images", "form validation").
2. **Retrieve the guide** and follow it, including the fallback our policy needs.
3. **Check the code against the guide** before calling the work done.
4. **Name the guide ids in the pull request**, next to the checklist review ([Agent review](frontend-checklist.md#agent-review)).

**The repo's own rules win.** If Cobalt has the component, use it ([UI and Cobalt](ui.md)). The guidance shapes how Cobalt and any thin local component are built. It never replaces Cobalt.

## The rules

**Decided by the owner ([D38](../decisions.md)).** These are rules from the guides that the handbook did not already have. The "Guide" column is the id to `retrieve` for the details and the fallback.

### HTML and native UI

| Rule | Why | Guide |
| --- | --- | --- |
| **A modal is a `<dialog>` opened with `showModal()`.** Choose `closedby` on purpose. Always show a visible close button | The browser traps focus, dims the page and closes it on `Esc`. A custom modal has to rebuild all three and usually misses one | `dialog` |
| **A menu, tooltip or other non-modal overlay uses the `popover` attribute.** Popover is Newly available: feature-detect it and load the polyfill the guide names | It goes in the top layer and closes when you click outside, with no z-index fights and no click-outside handler | `html`, `declarative-dialog-popover-control` |
| **Show-and-hide content is `<details>` and `<summary>`** | Works by keyboard and screen reader with no JavaScript | `html` |
| **`<button>` for actions, `<a>` for navigation.** A button in a form that does not submit it has `type="button"` | A clickable `div` cannot be reached by keyboard and has no name for a screen reader. A bare button in a form submits it by accident | `html` |

### Loading and responsiveness

| Rule | Why | Guide |
| --- | --- | --- |
| **The largest image above the fold (the LCP image) is in the HTML, has `fetchpriority="high"`, and is never lazy-loaded** | LCP (largest contentful paint) is the Core Web Vital for load speed. A lazy or script-inserted hero image is found late and drags it down. `fetchpriority` is Newly available, and browsers that lack it ignore it | `optimize-image-priority` |
| **Images and iframes below the fold have `loading="lazy"`. `srcset` always comes with `sizes`** | Without `sizes`, the browser assumes the image fills the screen and downloads the largest file | `performance` |
| **No `@import` in the CSS the browser receives** | Each `@import` is one more request in a chain before the page can draw. The `@import` lines in [`kit/ui/app.css`](../kit/ui/app.css) are fine: Tailwind bundles them at build time | `performance` |
| **Work over 50 ms on the main thread yields.** Use `scheduler.yield()` with the `setTimeout` fallback in the guide. Work over 250 ms moves to a Worker | INP (interaction to next paint) is the Core Web Vital for responsiveness. A long task freezes every click until it ends. `scheduler.yield()` has limited availability, so the fallback is required | `break-up-long-tasks` |
| **Preload only the fonts used above the fold, with `crossorigin`. Set `font-size-adjust: from-font` on text** | Preloading every font crowds out the rest of the page. The adjust keeps the fallback font the same size as the web font, so text does not jump when the font arrives | `performance`, `visually-stable-font-fallbacks` |

### Theme, colour and type

| Rule | Why | Guide |
| --- | --- | --- |
| **Declare `color-scheme`** on `:root` (and in a `<meta name="color-scheme">` tag on static pages) for each theme | Without it, scrollbars, form controls and the first paint stay light under a dark theme. Cobalt is dark by default | `dark-mode` |
| **Pages work in forced-colours mode** (Windows high contrast). Never show a border, separator or state with `box-shadow`, `background-image` or `border-image` alone | Forced colours removes those, so the state disappears for exactly the users who need it most | `color` |
| **Components respond to their container. Pages respond to the viewport.** Use container queries for a component, media queries for the page layout | A card that reads the screen width breaks when it is placed in a sidebar | `css-layout` |
| **`text-wrap: balance` on headings, `text-wrap: pretty` on body text.** Never on `*` | Fewer one-word lines. Each has a cost, so apply them only where they help | `typography` |

### Forms

| Rule | Why | Guide |
| --- | --- | --- |
| **Every input has the right `type`, `inputmode` and `autocomplete`** | Gives the right mobile keyboard, and lets the browser and password managers fill the form | `forms` |
| **Show errors after the user has interacted with a field, using `:user-invalid`. Keep `aria-invalid` in step with it** | `:invalid` marks every required field red before anyone has typed. A screen reader only hears about the error through `aria-invalid` | `validate-input-after-interaction`, `accessible-error-announcement` |

### Security

| Rule | Why | Guide |
| --- | --- | --- |
| **The Content-Security-Policy is a strict one.** Scripts are allowed by hash (static sites) or by a fresh nonce per request (server-rendered), with `'strict-dynamic'`. Include `object-src 'none'` and `base-uri 'none'`. Start in report-only mode | A policy that lists allowed hosts can be bypassed through any of those hosts. A hash or nonce allows only the scripts you shipped. This tightens the policy that [Security](security.md) (D17) already requires | `security` |
| **Never put an untrusted string into `innerHTML` or another HTML sink.** Use `textContent`, or sanitise the string first. Where an app writes HTML from strings, enforce Trusted Types (`require-trusted-types-for 'script'`) | Writing strings into the page as HTML is the most common way cross-site scripting (XSS) gets in. Trusted Types is Newly available, and browsers that lack it ignore the directive | `trusted-types`, `sanitize-untrusted-html` |

## Where we differ from the guidance

| Guidance | What we do | Why |
| --- | --- | --- |
| Inline the critical CSS in `<head>` and load the rest later | Not done by hand | Astro and Vite already order and split CSS. Splitting it by hand is upkeep that breaks quietly whenever a page changes |
| Polyfill Newly available features, such as Popover and Invoker Commands | Only where a feature is actually used, and loaded only when feature detection fails | A polyfill is a dependency. One that always loads costs every visitor bytes that most browsers do not need |

## Where Cobalt stands

Checked on 2026-12-22 against Cobalt's `main`.

| Rule | Cobalt | Tracked in |
| --- | --- | --- |
| `color-scheme` for each theme | Not declared. Until it is, each app declares it | [cobalt#59](https://github.com/Q-Labs/cobalt/issues/59) |
| Forced-colours mode | A focused Input cannot be told apart from an unfocused one | [cobalt#59](https://github.com/Q-Labs/cobalt/issues/59) |
| No `@import` in the CSS the browser receives | The token file `@import`s Google Fonts | [cobalt#59](https://github.com/Q-Labs/cobalt/issues/59) |
| A modal is a `<dialog>` | No released Modal. The one in review is a custom `div` | [cobalt#60](https://github.com/Q-Labs/cobalt/issues/60) |

## Not verified

- **`npx skills update` on the pinned skill.** The install was run in seven repos. An update has not been.
- **The pin and the CLI can drift.** The skill's files are pinned, but its instructions run `modern-web-guidance@latest`, so the guides an agent retrieves can be newer than the ones in the repo.
