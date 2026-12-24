# AGENTS.md — repository root

Rules for AI coding agents working in this course repository. A folder-level `AGENTS.md` adds stricter rules and
wins inside its folder. The Lab 6 homework rules are in [`lab6/homework/AGENTS.md`](lab6/homework/AGENTS.md).

## Approved technology stack (Lab 6)
- Frontend: React 19 (`createRoot`), TypeScript strict, Zod v4, Vite, Firebase v10+ modular SDK.
- Backend: Express 5, Mongoose, signed direct uploads (Cloudinary or R2/S3), Multer >= 2.3.0.
- Agents: `@modelcontextprotocol/server` v2, AI SDK `ToolLoopAgent` with `stopWhen: isStepCount(15)` and
  `toolApproval: { propose_a11y_patch: 'user-approval' }`.

## Mandatory verification pipeline (run in the package you changed)
1. `npm run typecheck` with 0 errors.
2. `npm run lint` where the package has it.
3. `npm run test` (Vitest).
4. `npx playwright test` for UI or audit changes.

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs the same steps for the Lab 6 homeworks on every push and pull request.

## Strictly forbidden
- `gridfs-stream`, `multer-gridfs-storage`, `ReactDOM.render`, the Firebase v8 client SDK.
- Committing secrets, private keys, `.env` files or `*.herokuapp.com` URLs.
- Letting an agent write files without explicit human approval.

Log every AI mistake in the `AI_FAILURE_AUDIT.md` of the folder you work in (Lab 6: [`lab6/AI_FAILURE_AUDIT.md`](lab6/AI_FAILURE_AUDIT.md),
homeworks: [`lab6/homework/AI_FAILURE_AUDIT.md`](lab6/homework/AI_FAILURE_AUDIT.md)).
