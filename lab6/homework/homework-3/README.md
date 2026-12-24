# Lab 6 · Homework 3 — Man Dan FC Streak Tracker, CI/CD & Observability

Live consecutive losing-streak counter and 2nd-from-bottom relegation dashboard for the fictional **Man Dan FC**, with
post-match fan reaction stories, a GitHub Actions quality gate and Sentry RUM (spec: slide 21, contract: slide 32).

> The league, clubs and results are fictional demo data entered by admins. Nothing is pulled from a real football provider.

## Checklist và hình (slide 21, 32)
Chạy trên máy, dữ liệu trận đấu là hư cấu. Hình 1 dùng đăng nhập Google qua Firebase, Pusher thật và MongoDB 8 trong Docker (không phải Atlas).

- [x] Đếm chuỗi thua, áp chót bảng, fan reaction stories
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/01-streak-bang-stories.png`

- [x] Lighthouse accessibility ≥ 95 (đo ở máy)
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/02-lighthouse-sentry.png`

- [x] CI trên GitHub Actions: typecheck, ESLint, Vitest ca biên, Playwright
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/03-ci-test.png`

- [x] Sentry `browserTracingIntegration` + LCP/INP/CLS: có code và test, không có hình vì chưa có DSN
- [ ] Chưa có live URL, chưa gửi dữ liệu Sentry thật

## Status

| Requirement (slide 21 / 32 / 33) | Where |
| --- | --- |
| Real-time losing-streak counter | `server/src/domain/league.ts`, `client/src/components/StreakCard.tsx`, Pusher `hw3-tracker` + polling fallback |
| 2nd-from-bottom standings delta | `buildTrackerSummary` → `secondFromBottom`, `pointsAboveSecondFromBottom`, `positionChange`; `RelegationPanel.tsx`, `StandingsTable.tsx` |
| Post-match fan reaction stories | `POST/GET /api/v1/reactions` (Firebase-guarded, one per fan per match, TTL expiry), `ReactionStories.tsx`, Pusher `hw3-reactions` |
| `.github/workflows/ci.yml`: `tsc --noEmit`, ESLint, Vitest streak-edge tests, headless Playwright | [`.github/workflows/ci.yml`](../../../.github/workflows/ci.yml) |
| `@sentry/react` + `browserTracingIntegration()` + Core Web Vitals (LCP, INP, CLS) | `client/src/lib/observability.ts`, `client/src/main.tsx` |
| WCAG 2.2 AA, Lighthouse accessibility ≥ 95 | axe E2E (0 violations), Lighthouse 13.9: Accessibility **100** mobile and desktop |
| Architecture README, `.env.example`, `AI_FAILURE_AUDIT.md`, `AGENTS.md` | this file, `server/.env.example`, `client/.env.example`, [`AI_FAILURE_AUDIT.md`](AI_FAILURE_AUDIT.md), [`AGENTS.md`](AGENTS.md) |
| Live URL | Deploy steps below (needs your Render, Vercel, Atlas, Firebase, Pusher and Sentry accounts) |

## Architecture

```
 Browser (Vercel)                           API (Render)                         MongoDB Atlas
 React 19 createRoot + TS strict            Express 5 + TS strict + Zod          matches, reactions
 ├─ Zod-parsed REST + Pusher payloads  ──►  ├─ GET  /api/v1/tracker  ──derive──►  (replica set)
 ├─ Firebase Email/Password (ID token)      ├─ POST /api/v1/matches  (admin, Idempotency-Key)
 ├─ Sentry RUM: errors, traces, LCP/INP/CLS ├─ POST /api/v1/reactions (signed-in fan)
 └─ polling fallback (VITE_POLL_MS)         ├─ requireAuth → firebase-admin verifyIdToken
          ▲                                 └─ Change Streams ─► relay (debounce) ─► Pusher
          └──────────── Pusher Channels: hw3-tracker / summary.updated, hw3-reactions / reaction.created
```

- **Derived, never counted.** Streak, longest streak, table, position change and the 2nd-from-bottom gap are rebuilt from the stored
  results (`league.ts`), so a late, corrected or deleted result can never leave a stale number. The summary is cached until the next
  change event.
- **Ports and adapters.** `Store` has two adapters: `MongoStore` (Mongoose 9 + Change Streams) for real deploys and `MemoryStore`
  for tests, the Playwright API and offline demos. Routes, auth and the relay are the same code in both.
- **Ordering.** Every summary carries a strictly increasing `version`; the client keeps the newest and drops late or replayed pushes.
- **Idempotency.** The admin form sends one `Idempotency-Key` per result: a double click or a retry returns the first result (200,
  `Idempotent-Replayed: true`); the same key with another score is a 409.

```
hw3/
├── .github/workflows/ci.yml     # hygiene → typecheck → lint → Vitest → build → Playwright
├── AGENTS.md                    # rules for AI agents (stack, commands, forbidden patterns)
├── AI_FAILURE_AUDIT.md          # AI mistakes caught while building this, with fixes
├── server/                      # Express 5 API
│   ├── src/domain/              # league.ts (pure streak/table logic), schemas.ts (Zod), errors, types
│   ├── src/store/               # Store port, MemoryStore, MongoStore, change-stream mapping
│   ├── src/models/              # Mongoose schemas + indexes (unique fixture, createdAt desc, TTL)
│   ├── src/auth, middleware/    # Firebase verifier, Bearer guard, admin guard, error handler
│   ├── src/realtime/            # TrackerService, relay (debounce + dedupe), Pusher publisher
│   ├── src/routes/              # matches, reactions
│   ├── scripts/seed.ts          # demo season → Atlas (idempotent)
│   └── test/                    # 104 Vitest tests
└── client/                      # React 19 + Vite 8
    ├── src/lib/                 # env, schemas, api, realtime, auth, observability, format, state
    ├── src/hooks/, components/  # live resource hook, session, dashboard cards, forms
    ├── src/**/*.test.ts(x)      # 52 Vitest tests
    └── e2e/                     # 14 Playwright specs × desktop + mobile = 28 runs (axe WCAG 2.2 AA)
```

## API

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/healthz` | – | `{ ok, realtime: 'pusher' \| 'polling', auth }` |
| GET | `/api/v1/tracker` | – | Full summary: streaks, position, change, 2nd-from-bottom gap, standings, recent results, `version` |
| GET | `/api/v1/matches` | – | All results, newest first |
| POST | `/api/v1/matches` | admin | Zod-validated result; optional `Idempotency-Key` header |
| PATCH | `/api/v1/matches/:id` | admin | Correct score, kick-off or matchday |
| DELETE | `/api/v1/matches/:id` | admin | Also removes that match's stories |
| GET | `/api/v1/reactions?matchId=&limit=` | – | Stories newest first; author uid is never exposed |
| POST | `/api/v1/reactions` | signed in | `{ matchId, mood: furious \| heartbroken \| hopeful \| proud, text ≤ 280 }`, one per fan per match |
| GET | `/api/v1/me` | signed in | `{ uid, name, isAdmin }` |

Errors are JSON `{ error: { code, message, issues? } }`: 400 validation, 401 missing/invalid token (with `WWW-Authenticate`),
403 not admin, 404, 409 conflict, 413 body > 16 kB, 429 more than `WRITE_RATE_LIMIT_PER_MIN` writes.

## Run locally (Windows PowerShell)

Node.js ≥ 22.12 is required (`node -v`).

**Quick demo, no cloud accounts** (in-memory data, test sign-in):

```powershell
# Terminal A
cd server
npm ci
$env:DATA_STORE="memory"; $env:SEED_DEMO="true"; $env:AUTH_MODE="dev"; $env:ADMIN_UIDS="coach"; $env:CLIENT_ORIGIN="http://localhost:5173"
npm run dev                      # http://localhost:5003

# Terminal B
cd client
npm ci
$env:VITE_DEV_AUTH="true"; $env:VITE_POLL_MS="2000"
npm run dev                      # http://localhost:5173 → sign in with test user id "coach" (admin) or any other id (fan)
```

**Real setup** (Atlas + Firebase + Pusher + Sentry):

```powershell
cd server; copy .env.example .env    # MONGODB_URI (db lab06_hw3), FIREBASE_PROJECT_ID, ADMIN_UIDS, PUSHER_*
npm ci; npm run seed -- --reset      # 40 results: Man Dan FC 9th of 10, 4 defeats in a row
npm run dev

cd ..\client; copy .env.example .env.local   # VITE_API_BASE_URL, VITE_FIREBASE_*, VITE_PUSHER_*, VITE_SENTRY_DSN
npm ci; npm run dev
```

`ADMIN_UIDS` is your Firebase user's UID (Firebase console → Authentication → Users). Enable Email/Password sign-in.

## Quality gates

```powershell
# server/
npm run typecheck; npm run lint; npm test; npm run build
# client/
npm run typecheck; npm run lint; npm test; npm run build
npx playwright install chromium      # first time only
npx playwright test                  # starts the in-memory API on :5103 and the e2e build on :4173 by itself
```

| Suite | Count | Covers |
| --- | --- | --- |
| Server Vitest | 104 | 14 streak-edge cases, standings tie-breaks, 2nd-from-bottom gap, position change, demo season, Zod schemas, env safety, MemoryStore rules, stubbed MongoStore, Mongoose validation + indexes, change-stream mapping, relay debounce/dedupe/failure, full HTTP API via supertest (401/403/409/413/429, idempotency, CORS, headers) |
| Client Vitest | 52 | Text helpers, realtime ordering, API client + Zod contract errors, auth adapters, Sentry/Web Vitals units, every component, App states (loading, error + retry, polling update, fan vs admin) |
| Playwright | 14 specs × 2 viewports | Dashboard numbers, table, recent results, API outage + recovery, contract break, admin enters a 0–0 draw and a second browser sees the streak reset with no reload, correction → 5, delete → 4, concurrent idempotent double submit, 401/403, fan story live in a second browser, one story per fan, form validation, axe WCAG 2.2 AA on public and signed-in views, skip link and keyboard access |

Lighthouse 13.9 on the production build (local preview): mobile and desktop **Performance 100, Accessibility 100,
Best Practices 100, SEO 100**, CLS 0. Run it again on your live URL for the report.

## Deploy

1. **Atlas:** cluster (replica set by default, needed for Change Streams), database `lab06_hw3`, Network Access allow Render.
2. **Render (API):** Root `server`, Build `npm ci --include=dev && npm run build` (TypeScript is a dev dependency), Start `npm start`, `NODE_VERSION=22`. Env: everything from
   `server/.env.example` with `NODE_ENV=production`, `DATA_STORE=mongo`, `AUTH_MODE=firebase`,
   `CLIENT_ORIGIN=https://<your-app>.vercel.app,http://localhost:5173`. Then run `npm run seed` once (locally, pointed at Atlas).
3. **Vercel (web):** Root `client`, framework Vite, env `VITE_*` from `client/.env.example` with `VITE_API_BASE_URL=<Render URL>`
   and `VITE_DEV_AUTH=false`.
4. **Firebase:** Authentication → Settings → Authorized domains → add the Vercel domain.
5. **Sentry:** React project DSN in `VITE_SENTRY_DSN`. Throw a test error in the browser console flow and check the issue and its
   trace; Web Vitals appear as measurements on page-load transactions.
6. **CI:** the course repo runs `<repo>/.github/workflows/ci.yml`, which covers this homework. The copy in this folder is for using HW3 as its own repository.

## What needs real keys (not verified in the build sandbox)

- MongoDB Atlas reads/writes, index sync and Change Streams (no `mongod` was available; the Mongo adapter is tested with stubbed
  models, the change-event mapping with unit tests).
- Firebase ID-token verification against Google's public keys (tests use a fake verifier; a malformed token is rejected offline).
- Pusher delivery (tests use a recording publisher; the client falls back to polling, which the E2E uses).
- Sentry ingestion of errors, traces and Web Vitals; the live Vercel/Render URLs; Lighthouse on the live URL.

## Suggested commits (about 10, atomic)

1. `chore(hw3-server): init Express 5 + TypeScript strict API with Zod env`
2. `feat(hw3-server): derived league logic (streak, table, 2nd-from-bottom) with Vitest edge tests`
3. `feat(hw3-server): Store port with MemoryStore, Mongoose models and MongoStore`
4. `feat(hw3-server): Firebase Bearer guard, matches and reactions routes, idempotency`
5. `feat(hw3-server): Change Streams relay to Pusher, bootstrap and demo season seed`
6. `chore(hw3-client): init Vite + React 19 createRoot + TS strict + ESLint (jsx-a11y)`
7. `feat(hw3-client): Zod API client, realtime, auth adapters and Sentry observability`
8. `feat(hw3-client): accessible dashboard, stories and admin result form`
9. `test(hw3): Vitest component suites and Playwright E2E with axe`
10. `ci(hw3): GitHub Actions quality gate; docs: README, AGENTS.md, AI_FAILURE_AUDIT.md`
