# HW3 — verification log (19 Dec 2026)

Written fresh from the Lab 6 slides (spec slide 21, contract slide 32, rubric slide 33). Checks were run on a clean
copy of this folder (`cp -r lab06/hw3`, `git init`, `npm ci`), Node 22.24.0, npm 10.9.9, Linux.

## Results

| Step | Command | Result |
| --- | --- | --- |
| Hygiene: no tracked secret files | `git ls-files \| grep -E '\.env$\|firebase-service-account'` | PASS (none) |
| Hygiene: no Heroku URL / gridfs-stream | `git grep -nE 'herokuapp\.com\|gridfs-stream' …` (as in ci.yml) | PASS; negative test with a planted URL was caught |
| CI YAML parses | `python3 -c "yaml.safe_load(...)"` | PASS (jobs: hygiene, server, client, e2e) |
| Server install | `cd server && npm ci` | PASS, `npm audit`: 0 vulnerabilities |
| Server typecheck | `npm run typecheck` | PASS |
| Server lint | `npm run lint` (typescript-eslint strictTypeChecked) | PASS, 0 problems |
| Server tests | `npm test` | PASS, 10 files, **104 tests** |
| Server build | `npm run build` | PASS |
| Server smoke | `DATA_STORE=memory SEED_DEMO=true AUTH_MODE=dev node dist/server.js` + curl | PASS: tracker 9th/10, streak 4; POST 0–0 draw → streak 0 |
| Client install | `cd client && npm ci` | PASS, `npm audit`: 0 vulnerabilities |
| Client typecheck | `npm run typecheck` | PASS |
| Client lint | `npm run lint` (strictTypeChecked + react-hooks + jsx-a11y strict) | PASS, 0 problems |
| Client tests | `npm test` | PASS, 8 files, **52 tests** |
| Client build | `npm run build` | PASS (main chunk 157 kB gzip) |
| E2E | `CI=1 npx playwright test` | PASS, **28/28** (14 specs × desktop + mobile), no retries needed |
| Lighthouse 13.9.1 (production build, local preview, seeded API) | mobile / desktop | Performance 100 / 100, **Accessibility 100 / 100**, Best Practices 100 / 100, SEO 100 / 100, CLS 0 / 0 |

Server coverage (`npx vitest run --coverage`): domain logic 98% statements; overall lower only because `mongoStore.ts`
runs against a real Atlas cluster (see below).

## Not verified here (needs the owner's accounts)

- MongoDB Atlas queries, index sync and Change Streams: the proxy blocked the `mongod` download, so `mongodb-memory-server`
  could not run. Covered instead by stubbed-model tests (`server/test/mongoStore.test.ts`), schema/index tests and change-event
  mapping tests.
- Firebase ID-token verification against Google's keys (fake verifier in tests; malformed token rejected offline).
- Pusher delivery (recording publisher in tests; E2E uses the client's polling fallback).
- Sentry ingestion, the live Render/Vercel URLs, GitHub Actions on GitHub itself, Lighthouse on the live URL.
- Playwright browsers: the Playwright CDN was blocked, so E2E ran on Chromium 158 from the npm package `@sparticuz/chromium`
  via `PW_CHROMIUM_PATH=/tmp/chromium`. CI installs the normal browser with `npx playwright install --with-deps chromium`.

## Folder hygiene

No `node_modules`, `dist`, `dist-e2e`, `coverage`, `playwright-report` or `test-results` in this folder; lockfiles kept.
