# HW2 — verification record (2026-12-19)

Project: `lab06/hw2/mcp-dev-agent/` (written from scratch from slides 20, 26, 27, 28, 29 and 31).
Checks were run on a clean copy of this folder (`npm ci` from the lockfile), Node 22.24.0, npm 10.9.9, Linux.

## Commands and results

| Command | Result |
| --- | --- |
| `npm ci` | added 210 packages, 0 vulnerabilities |
| `npm run typecheck` (tsc --noEmit, strict) | exit 0, 0 errors |
| `npm run lint` (ESLint 10, typescript-eslint strict type-checked) | exit 0, 0 problems |
| `npm test` (Vitest 5) | exit 0, **82 passed / 82**, 11 files, about 10 s |
| `npm run build` (tsc -> dist/) | exit 0; `node dist/src/server.js` answers `initialize` over stdio |
| `npm audit --omit=dev` | 0 vulnerabilities |
| `npm run scan` on `lab06/hw1` (SCAN_ROOT) | 84 files, 0 critical, 0 warning, 5 info |
| `npm run scan` on HW2 itself | 71 files, 0 critical, 0 warning, 1 info (a fake key in a test) |
| `npx playwright test` (browser E2E, 2 tests) | **not run here**: this sandbox cannot download Chromium |

Tests per file:

| File | Tests | What it proves |
| --- | --- | --- |
| `tests/unit/scanEnvSecrets.test.ts` | 16 | regex rules, Babel AST, `.env` tracked/ignored/not-ignored via git and `.gitignore`, masking, allow-list, scope guard, placeholders |
| `tests/unit/a11yFixers.test.ts` | 13 | every fixer (lang, title, alt, button name, labels, heading order, contrast), JSX, idempotence, WCAG contrast maths |
| `tests/unit/audit.test.ts` | 9 | ARIA snapshot parser and checks, axe + tree merge without double counting, origin allow-list (no browser start for refused URLs), missing-browser error |
| `tests/unit/lib.test.ts` | 9 | masking, fingerprints, path guard (`../`, absolute, symlink escape), walker, tool results |
| `tests/unit/proposeA11yPatch.test.ts` | 7 | write + unified diff, dry run, rule subset, exact edits, `$` safety, patch-root guard, concurrent writes |
| `tests/unit/config.test.ts` | 5 | env defaults, empty values, origin normalising, fail-fast, allow-list validation |
| `tests/integration/agent.test.ts` | 7 | ToolLoopAgent + real MCP server + scripted model: pause before patch, no write before yes, denial keeps file, forged approval rejected, 15-step cap, cap across approvals, only 3 tools offered |
| `tests/integration/transports.test.ts` | 7 | stdio: every stdout line is JSON-RPC, logs on stderr; HTTP: 127.0.0.1 bind, 403 foreign Origin, Host check, 405 GET, full SDK client flow |
| `tests/integration/mcpServer.test.ts` | 5 | tool list, annotations, input/output schemas, audit -> patch -> audit = 0, recoverable `isError` |
| `tests/integration/cli.test.ts` | 3 | agent refuses to start without a key, scan exit codes, audit refuses foreign origin |
| `tests/integration/stdioAgent.test.ts` | 1 | the runner's real wiring: AI SDK MCP client spawns the server over stdio, approved patch lands |

## What could not be verified here (needs real keys or a browser)

- **Gemini run** (`npm run agent`): needs `GOOGLE_GENERATIVE_AI_API_KEY`. The agent loop, approval gate and step cap are
  tested with a scripted model instead; only the real model's choices are untested.
- **Real Chromium** (`audit_wcag_route` in a browser, `npx playwright test`, `npm run audit:route`): Chromium downloads
  are blocked in this sandbox. The audit logic is tested with real axe-core inside jsdom, which cannot judge colour
  contrast, so the contrast check before and after the patch is only covered by the E2E test. On a normal machine run
  `npx playwright install chromium` once, then `npx playwright test` (expected: 2 passed).
- No Atlas, Firebase or storage keys are used by HW2.

## Housekeeping

- No `node_modules/`, `dist/`, `.sandbox/` or `.env` in this folder; `package-lock.json` is kept.
- The unfinished HW2 draft that the HW1 thread left here (`PARTIAL_FROM_HW1_THREAD.md` and its `mcp-dev-agent/` files)
  was archived, not deleted, and replaced by this version.
- Nothing was pushed to GitHub.
