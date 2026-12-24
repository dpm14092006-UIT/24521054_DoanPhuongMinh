# AI_FAILURE_AUDIT.md — Homework 3

Every entry is a mistake made by an AI assistant (including the one that wrote this homework) or a gap in the
slide contract that AI tools copy blindly. Each entry has four parts: **AI output**, **How it was caught**,
**Root cause**, **Fix and verification**. Entries AUD-01 to AUD-10 are dated 2026-12-19.

The commit is the one that brought the fixed code into the repository. These mistakes were fixed before the first commit, so the broken code itself is only in the excerpt, not in git history.

## AUD-01 — CI pinned to Node 20

Commit: `c7acd1d, 7710b1c`

- **AI output:** The slide 32 contract (and AI tools that reproduce it) uses `actions/setup-node@v4` with `node-version: 20`.
- **How it was caught:** `npm view firebase-admin engines` → `>=22`; Vitest 5 → `^22.12.0 || ^24 || >=26`; jsdom 31 → `^22.22.2 || …`.
  `npm ci` on Node 20 prints EBADENGINE warnings and Vitest refuses to start.
- **Root cause:** The contract predates the current majors of these packages.
- **Fix and verification:** `ci.yml` uses Node 22 (`NODE_VERSION: 22`, with a comment), both `package.json` files declare
  `"engines": { "node": ">=22.12.0" }`. Local runs on Node 22.24 pass every job.

## AUD-02 — "Mongoose 8" from the rubric shipped a critical driver vulnerability

Commit: `7710b1c`

- **AI output:** `npm i mongoose@^8` to match "Mongoose 8 schema" in the slide 33 rubric.
- **How it was caught:** `npm audit` → 2 critical advisories in the bundled `mongodb` driver
  (GHSA-qmhq-mh7j-xr7c SRV redirect, GHSA-77w5-j825-v4qm reply leak, GHSA-c5cf-gf4q-92vj OIDC token leak). The fix is only in
  `mongoose >= 9.11.5`.
- **Root cause:** Following a version number from a rubric instead of checking advisories.
- **Fix and verification:** Upgraded to Mongoose 9 (same schema API, explicit compound indexes kept). `npm audit` → 0 vulnerabilities.
  The deprecated `{ new: true }` option was replaced with `{ returnDocument: 'after' }` (caught by `@typescript-eslint/no-deprecated`).

## AUD-03 — Contract `observability.ts` initialises Sentry unconditionally and mislabels CLS

Commit: `1c02a34`

- **AI output:** Slide 32 calls `Sentry.init()` at import time with `dsn: import.meta.env.VITE_SENTRY_DSN`, hard-codes
  `tracePropagationTargets` to `api.s3t-lab6.uit.edu.vn`, and records every vital with unit `'millisecond'`.
- **How it was caught:** Code review against the Sentry and web.dev docs; a Vitest case asserts the units.
- **Root cause:** CLS is a unitless score; an empty DSN in CI/Playwright still initialises the SDK; the hard-coded domain
  is not where this API is deployed, so `sentry-trace`/`baggage` would never reach it.
- **Fix and verification:** `initObservability()` returns early when `VITE_SENTRY_DSN` is empty, derives the propagation
  target from `VITE_API_BASE_URL`, and `trackCoreWebVitals` sends CLS with no unit and raises a warning event for a poor
  vital. The API's CORS allows `sentry-trace` and `baggage`. Tests: `client/src/lib/observability.test.ts` (3 cases).

## AUD-04 — Hallucinated Sentry option

Commit: `1c02a34`

- **AI output:** `Sentry.init({ …, sendDefaultPii: false })`.
- **How it was caught:** `tsc -b` → TS2353 `'sendDefaultPii' does not exist in type 'BrowserOptions'` for `@sentry/react` 11.
- **Root cause:** Option name remembered from older SDK versions.
- **Fix and verification:** Removed (no PII is sent by default). Typecheck passes.

## AUD-05 — Deprecated Vite bundling options

Commit: `1c02a34`

- **AI output:** `build.rollupOptions.output.manualChunks` to split Firebase/Sentry/Pusher.
- **How it was caught:** `@typescript-eslint/no-deprecated` on `vite.config.ts`: Vite 8 builds with Rolldown and replaces these options.
- **Root cause:** Vite 5/6 era config.
- **Fix and verification:** Removed; Firebase, Pusher and web-vitals are loaded with dynamic `import()` instead, so Rolldown splits
  them on its own. Build passes; Lighthouse performance 100.

## AUD-06 — ESLint 10 vs eslint-plugin-jsx-a11y

Commit: `1c02a34`

- **AI output:** Installing ESLint 10 together with `eslint-plugin-jsx-a11y`.
- **How it was caught:** `npm i` → `ERESOLVE`: jsx-a11y 6.10 peers on ESLint ≤ 9.
- **Root cause:** Picking "latest" for every package without checking peers.
- **Fix and verification:** The client uses ESLint 9 (jsx-a11y strict is worth more than the newer core); the server keeps ESLint 10.
  Both lint runs pass.

## AUD-07 — Duplicate accessible name on the standings table

Commit: `bf441c3`

- **AI output:** `<section aria-labelledby="standings-title">` wrapping `<div role="region" aria-labelledby="standings-title">`.
- **How it was caught:** A Testing Library query for the region found two matches; axe's `landmark-unique` would flag it.
- **Root cause:** Reusing one label id for two landmarks.
- **Fix and verification:** The scroll container is now `aria-label="League table, scrollable"`. Component test and the axe E2E pass.

## AUD-08 — Layout shift (CLS 0.179) on desktop

Commit: `bf441c3`

- **AI output:** A 70vh skeleton that is replaced by the dashboard after the first fetch.
- **How it was caught:** Lighthouse 13.9 desktop: Performance 92, CLS 0.179, culprit `main#main`.
- **Root cause:** The page grew taller than the viewport after data arrived, the vertical scrollbar appeared and the centred
  layout moved sideways.
- **Fix and verification:** `html { scrollbar-gutter: stable }` and a 100vh skeleton. Lighthouse desktop and mobile:
  Performance 100, Accessibility 100, Best Practices 100, SEO 100, CLS 0.

## AUD-09 — Deprecated React and Zod APIs

Commit: `1c02a34, bf441c3`

- **AI output:** `FormEvent<HTMLFormElement>` (React) and `{ message: '…' }` in Zod refinements.
- **How it was caught:** `@typescript-eslint/no-deprecated` in `strictTypeChecked`.
- **Root cause:** `@types/react` 19.3 deprecates `FormEvent` (use `SubmitEvent`); Zod 4 renamed `message` to `error`.
- **Fix and verification:** Updated; lint clean.

## AUD-10 — Streak kept as a counter (design trap)

Commit: `7710b1c`

- **AI output:** A common AI suggestion is `$inc: { losingStreak: 1 }` on each defeat and reset on a draw.
- **How it was caught:** Streak-edge tests: a late result entered out of order, a corrected score (draw → defeat) and a deleted
  result all leave a counter wrong.
- **Root cause:** A counter is a cache of history with no way to rebuild it after a correction.
- **Fix and verification:** `league.ts` derives everything from the results on read (cached until the next change event).
  Tests: 14 streak-edge cases in `server/test/league.test.ts`, API tests for correction/delete, and the Playwright spec
  `streak-edges.spec.ts` (draw → 0 live in a second browser, correction → 5, delete → back to 4).

## OPS-01 — What could not be verified in this sandbox

- MongoDB Atlas queries and Change Streams: no `mongod` binary could be downloaded here. The Mongo adapter is covered by stubbed-model
  tests and the change-event mapping by unit tests; the full path needs a real Atlas cluster (README → "What needs real keys").
- Firebase token verification against Google's keys, Pusher delivery, Sentry ingestion and the live Vercel/Render URLs need the
  owner's accounts.
- Playwright ran locally against a Chromium 158 build from npm (`PW_CHROMIUM_PATH`), because the Playwright browser CDN was blocked;
  CI uses `npx playwright install --with-deps chromium`.

Update 2026-12-24: the Mongo adapter and Change Streams were later checked against a local MongoDB 7.0.24 replica set (see ../VERIFICATION.md). Atlas itself is still untested.

## HW3-11 — Concurrent summary reads during a match change

Commit: `c557f7f`

- Lab 6 import verification, 2026-12-19.
- A store read could finish after a match-change event invalidated the cache, then cache the older snapshot.
- The tracker now records the match revision and retries reads when a change occurs during the read.
- `server/test/trackerService.test.ts` reproduces the race with a delayed read and passes with the fix.
