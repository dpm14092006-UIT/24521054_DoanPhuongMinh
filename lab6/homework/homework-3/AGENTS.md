# AGENTS.md — Lab 6 Homework 3 (Man Dan FC Streak Tracker, CI/CD & Observability)

Rules for any AI coding agent (Claude, Copilot, Cursor, MCP agents) working in this folder.
Humans follow them too. If a rule blocks you, stop and ask; do not work around it.

## Stack (do not swap without updating README + AI_FAILURE_AUDIT.md)

| Layer | Choice |
| --- | --- |
| Runtime | Node.js ≥ 22.12 (CI uses 22) |
| API | Express 5, TypeScript strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), Zod 4 at every boundary |
| Data | MongoDB Atlas via Mongoose 9 (`DATA_STORE=mongo`); `MemoryStore` only for tests, E2E and offline demos |
| Realtime | Change Streams → `startRelay` → Pusher Channels (`hw3-tracker`, `hw3-reactions`); polling fallback in the client |
| Auth | Firebase ID tokens verified by `firebase-admin` (`Authorization: Bearer …`); admins = `ADMIN_UIDS` or custom claim `admin: true` |
| Web | React 19 `createRoot`, Vite 8, TypeScript strict, Zod-parsed responses and Pusher payloads |
| Observability | `@sentry/react` + `browserTracingIntegration()`, Core Web Vitals (LCP, INP, CLS) via `web-vitals` → `trackCoreWebVitals` |
| Tests | Vitest (server + client), Testing Library, Playwright + `@axe-core/playwright` (WCAG 2.2 AA) |
| CI | `.github/workflows/ci.yml`: hygiene → typecheck → lint → Vitest → build → Playwright |

## Commands (run from `server/` or `client/`)

```
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npx playwright test        # client/ only; boots the in-memory API + production build itself
```

A change is done only when all of the above pass locally. Never report "tests pass" without running them.

## Domain rules

- The losing streak, longest streak, table, position change and 2nd-from-bottom gap are **derived** from stored
  results on every read (`server/src/domain/league.ts`). Never store them as counters: a corrected or deleted
  result must always produce the right numbers.
- Streak order is `playedAt`, then `matchday`, then id. A draw or a win ends a losing streak.
- Every new streak/table rule needs a Vitest edge case in `server/test/league.test.ts` first.
- `POST /api/v1/matches` honours `Idempotency-Key`. Same key + same body → 200 replay; same key + other body → 409.

## Forbidden patterns (slide 33 hard penalty: −20 points)

- Committing `.env`, `.env.local`, service-account JSON or any key/secret. Only `.env.example` files are tracked.
- Dead `*.herokuapp.com` endpoints or `gridfs-stream` / GridFS imports.
- `ReactDOM.render`, `findDOMNode`, string refs, or any React < 18 root API.
- Mutating routes without `requireAuth` (and `requireAdmin` for results). No unguarded write tools for agents.
- `AUTH_MODE=dev` outside `DATA_STORE=memory` + non-production (the env schema already refuses it; do not loosen it).
- Reading request bodies, query strings, env vars or Pusher payloads without a Zod schema.
- `any`, `@ts-ignore`, or disabling a lint rule without a comment that explains why.
- Sending PII to Sentry, or a hard-coded Sentry DSN / Pusher secret in source.

## Agent workflow

1. Read the relevant tests before editing code. Add or update a failing test first for behaviour changes.
2. Keep commits atomic and conventional (`feat(hw3-server): …`, `test(hw3-client): …`, `ci(hw3): …`).
3. Log every AI mistake you catch (hallucinated API, wrong version, failing check) in `AI_FAILURE_AUDIT.md`
   with: AI output → how it was caught → root cause → fix and verification.
4. Do not change the CI workflow to make a failing check pass; fix the code.
