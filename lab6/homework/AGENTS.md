# AGENTS.md — Lab 06 Homeworks

Rules for AI coding agents (Claude Code, Copilot, Cursor and the HW2 ToolLoopAgent) working anywhere in this
folder. Folder-level files add stricter rules and win inside their folder:
[`homework-2/mcp-dev-agent/AGENTS.md`](homework-2/mcp-dev-agent/AGENTS.md) and [`homework-3/AGENTS.md`](homework-3/AGENTS.md).

## Layout
| Folder | What | Packages |
| --- | --- | --- |
| `homework-1/` | Media social platform (evidence feed, stories, signed direct upload) | `homework-1/server`, `homework-1/client` |
| `homework-2/` | Custom web-dev MCP server (3 tools) + bounded QA agent | `homework-2/mcp-dev-agent` |
| `homework-3/` | Man Dan FC streak tracker, CI/CD, Sentry | `homework-3/server`, `homework-3/client` |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (repository root) | One pipeline for all packages | – |

## Approved technology stack
- Frontend: React 19 (`createRoot`), TypeScript strict, Zod v4, Vite, Firebase v10+ modular SDK, `pusher-js`.
- Backend: Express 5 (native async handlers), Mongoose (v9; the v8 contract API, see `homework-1/AI_FAILURE_AUDIT.md` HW1-09),
  Cloudinary signed direct upload, Multer ≥ 2.3.0 in memory with a synchronous `fileFilter` and magic-byte checks,
  Firebase Admin ID-token guard.
- Agents: `@modelcontextprotocol/server` v2 (`registerTool`, stdio or Streamable HTTP bound to 127.0.0.1 with
  Origin checks), AI SDK `ToolLoopAgent` with `stopWhen: isStepCount(15)` and
  `toolApproval: { propose_a11y_patch: 'user-approval' }`.
- Observability: `@sentry/react` with `browserTracingIntegration()` and Core Web Vitals (LCP, INP, CLS).
- Node ≥ 22.

## Mandatory verification pipeline (run in the package you changed)
1. `npm run typecheck` — 0 errors.
2. `npm run lint` — 0 problems.
3. `npm test` — Vitest green.
4. `npm run build` where the package has one.
5. `npx playwright test` (or `npm run e2e` / `npm run test:e2e`) for UI or audit changes.

## Strictly forbidden
- Committing `.env`, `.env.local`, `*service-account*.json`, private keys or any API key (`.env.example` and
  `homework-3/client/.env.e2e`, which holds no secrets, are the only env files in git).
- `gridfs-stream`, `multer-gridfs-storage`, `ReactDOM.render`, Firebase v8 / `firebase/compat`, Node `form-data`
  in browser code, `*.herokuapp.com` URLs.
- MCP v1 `server.tool()` / `SSEServerTransport`; writing anything but JSON-RPC to an MCP server's stdout.
- An agent loop without `stopWhen`, or any tool that writes files without explicit human approval.
- Logging SDK error objects (they can contain credentials): log a status and `message` only.
- Calling `res.json()` without checking `res.ok`, or using request bodies without Zod validation.
- Editing files outside the folder the task names.

## Pull requests
Conventional Commits with a scope (`feat(lab6-homework-1): …`, `fix(lab6-homework-3): …`), one verified change per commit.
Every AI mistake found on the way goes into that homework's `AI_FAILURE_AUDIT.md` (date, context, broken
excerpt, fix, proof).
