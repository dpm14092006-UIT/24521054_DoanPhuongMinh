# AGENTS.md

## Approved Technology Stack
- Frontend: React 19, TypeScript strict mode, Zod v4, Vite
- Backend: Express 5, Mongoose 8, Cloudinary signed upload, Firebase Auth
- Agent: MCP Server v2 (`@modelcontextprotocol/server`), AI SDK `ToolLoopAgent`

## Setup
1. `npm install`
2. Copy each `.env.example` to `.env` in the same folder and fill it in
3. `npm run dev`

## Mandatory Verification Pipeline
1. `npm run typecheck`
2. `npm run lint`
3. `npm run test`
4. `npx playwright test`

## Boundaries
- `propose_a11y_patch` writes files: always requires user approval
- Agents stop after 15 steps
- MCP server logs go to stderr only; stdout is JSON-RPC
- `packages/mcp-audit-server/test/fixtures` contains deliberate defects, do not fix or import

## Strictly Forbidden Patterns
- DO NOT import `gridfs-stream` or `multer-gridfs-storage`
- DO NOT invoke legacy `ReactDOM.render`
- DO NOT use Firebase v8 client SDK
- DO NOT commit plaintext secrets, private keys, or Heroku URLs

## PR Rules
- One purpose per commit; all CI checks green before review
- Log wrong AI output in `AI_FAILURE_AUDIT.md`
