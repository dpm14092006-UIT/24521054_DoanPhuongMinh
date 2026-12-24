# AGENTS.md — rules for AI coding agents working in this repository

This file follows the AAIF `AGENTS.md` convention (Linux Foundation Agentic AI Foundation). Any agent
(Claude Code, Codex, Gemini CLI, Copilot agent, our own QA agent) must follow it before changing code here.

## Project

Lab 06 Homework 2: a custom web-dev MCP server with three typed tools and a bounded, human-approved QA agent.

## Approved technology stack

- Runtime: Node.js >= 22.12, ES modules, TypeScript strict mode (`tsc --noEmit` must stay at 0 errors)
- Validation: Zod v4 for every tool input/output schema and for the environment
- MCP: `@modelcontextprotocol/server` v2 (`server.registerTool`), stdio transport by default, Streamable HTTP optional
- Agent: AI SDK 7 `ToolLoopAgent` with `stopWhen: isStepCount(15)` and `toolApproval`, MCP tools via `@ai-sdk/mcp`
- Browser QA: Playwright (`locator.ariaSnapshot()`) + `@axe-core/playwright` with WCAG 2.2 A/AA tags
- Tests: Vitest (unit + integration), Playwright Test (browser E2E)

## Mandatory verification pipeline

Run all of these and keep them green before you say a change is done:

1. `npm run typecheck` (tsc --noEmit) with 0 errors
2. `npm run lint` (ESLint, type-aware) with 0 errors
3. `npm test` (Vitest full suite)
4. `npm run build`
5. `npx playwright test` (browser E2E; needs `npx playwright install chromium` once)

## Tool permissions

| Tool | readOnlyHint | Autonomous? | Scope |
| --- | --- | --- | --- |
| `scan_env_secrets` | true | Yes | Reads files under `SCAN_ROOT` only; values are always masked |
| `audit_wcag_route` | true | Yes | Opens only origins in `AUDIT_ALLOWED_ORIGINS`; never clicks or types |
| `propose_a11y_patch` | false (destructiveHint: true) | **No** — needs `toolApproval: 'user-approval'` | Writes `.html/.htm/.jsx/.tsx` files under `PATCH_ROOT` only |

## Strictly forbidden

- DO NOT write anything to stdout from the MCP server: logs go to stderr (`src/lib/log.ts`), stdout is JSON-RPC only
- DO NOT use the removed MCP v1 API (`server.tool(...)`, `SSEServerTransport`)
- DO NOT configure an agent without `stopWhen` or with the deprecated `maxSteps`
- DO NOT remove or weaken the approval gate on `propose_a11y_patch`, and never let a tool call widen its own scope
  (`SCAN_ROOT`, `PATCH_ROOT` and the origin allow-lists are read once from the environment at startup)
- DO NOT bind the HTTP transport to anything but `127.0.0.1`, and do not drop the Origin/Host checks
- DO NOT commit `.env`, real API keys, private keys or `*.herokuapp.com` endpoints
- DO NOT import `gridfs-stream` / `multer-gridfs-storage`, call `ReactDOM.render`, or use the Firebase v8 SDK
- DO NOT mock `fetch` without `ok`/`status` in tests

## When you find AI-generated code that is plausible but wrong

Log it in `AI_FAILURE_AUDIT.md` with the date, the prompt context, the broken excerpt and the fix.
