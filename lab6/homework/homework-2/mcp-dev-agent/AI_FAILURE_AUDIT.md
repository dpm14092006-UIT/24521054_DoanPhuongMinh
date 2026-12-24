# AI_FAILURE_AUDIT.md — Homework 2

Plausible-but-wrong code found while building HW2 (slide 29 governance). Each entry was checked against the
installed packages (`ai` 7.1.15, `@modelcontextprotocol/server` 2.6.0, `playwright` 1.66.1, `zod` 4.6.7) or caught by
a failing test. The commit is the one that brought the fixed code into the repository. These mistakes were fixed before the first commit, so the broken code itself is only in the excerpt, not in git history.

| ID | Date | Where it came from | Broken excerpt | Why it is wrong | Fix (file) | Proof | Commit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| HW2-01 | 2026-12-19 | Slide 31 contract (`auditWcag.ts`) | `const snapshot = await page.accessibility.snapshot();` | `page.accessibility` was removed from Playwright; 1.66 has no such property, so the call throws | `locator('body').ariaSnapshot()` + own parser (`src/tools/auditWcag.ts`, `src/tools/ariaSnapshot.ts`) | `tests/unit/audit.test.ts` (parser), typecheck | e9b4eec |
| HW2-02 | 2026-12-19 | Slide 31 contract | `inputSchema: z.object({ url: z.string().url() })` | `z.string().url()` is deprecated in Zod 4 and also accepts `file:` / `javascript:` URLs | `z.url({ protocol: /^https?$/ })` plus an origin allow-list | `mcpServer.test.ts` "rejects input that does not match" | e9b4eec |
| HW2-03 | 2026-12-19 | Slide 31 contract | `chromium.launch(); page.goto(url); ... browser.close()` with no `try/finally` and no URL check | A failed `goto` leaks a browser process; any URL can be opened (SSRF to internal hosts) | `try/finally` close, origin allow-list before launch, request routing blocks other origins, redirect re-check | `audit.test.ts` "never starts the browser for a refused origin" | e9b4eec |
| HW2-04 | 2026-12-19 | Slide 27 contract | `model: 'anthropic/claude-3-5-sonnet-20241022'` | Retired model id, and a bare string needs the AI Gateway and its key | `@ai-sdk/google` with `GEMINI_MODEL` from `.env` (`src/agent/run.ts`) | runner refuses to start without a key (`cli.test.ts`) | 4351192 |
| HW2-05 | 2026-12-19 | Slide 27 contract | `toolApproval: { applyPatch: 'user-approval' }` with MCP tools | Approval keys must equal the tool names the agent receives; MCP tools are named `propose_a11y_patch`, so an `applyPatch` key gates nothing | `toolApproval: { propose_a11y_patch: 'user-approval' }` (`src/agent/qaAgent.ts`) | `agent.test.ts` "pauses before the patch" | 4351192 |
| HW2-06 | 2026-12-19 | Own first draft (common AI pattern) | `messages.push(...result.response.messages)` after an approval | `response` is only the final step; the result of the tool approved in the previous round is dropped, and the next call fails with `MissingToolResultsError` | `messages.push(...result.responseMessages)` (`src/agent/session.ts`) | `agent.test.ts` "keeps the whole session within the cap" (failed before the fix) | 4351192 |
| HW2-07 | 2026-12-19 | Own first draft | Stateless Streamable HTTP server passing `GET /mcp` to the transport | The SDK client opens a standalone SSE stream on GET that never ends, so shutdown hangs | Stateless server answers GET/DELETE with `405` (allowed by the spec) and closes sockets on stop | `transports.test.ts` (timed out before the fix) | 3e08870 |
| HW2-08 | 2026-12-19 | Slide 26 example | `return { content: [{ type: 'text', text: 'Clean: Zero leaked credentials detected.' }] }` | A hard-coded "clean" answer: the agent trusts a scan that never ran | Real regex + Babel AST + git-aware `.env` scanner (`src/tools/scanEnvSecrets.ts`) | `scanEnvSecrets.test.ts` (16 cases) | e9b4eec |
| HW2-09 | 2026-12-19 | Own first draft | Heading fix `next = min(level, prev + 1)` | Sibling headings drift: `h2,h4,h4` became `h1,h2,h3` instead of `h1,h2,h2` | Outline stack algorithm (`src/tools/a11yFixers.ts`) | `a11yFixers.test.ts` "repairs heading levels" (failed before the fix) | e9b4eec |
| HW2-10 | 2026-12-19 | Own first draft, found by scanning Homework 1 | MongoDB rule matched `mongodb+srv://<user>:<password>@<cluster>/db`; `VITE_FIREBASE_API_KEY` reported as a leak | Documented placeholders and RFC 2606 example hosts are not credentials; Firebase web keys are public by design, so a warning sends people after the wrong problem | Placeholder/example-host filter on URI rules; Firebase web key reported as info with the real advice (`src/tools/secretRules.ts`, `scanEnvSecrets.ts`) | `scanEnvSecrets.test.ts` "ignores documented placeholder URIs"; HW1 scan: 2 critical -> 0 | e9b4eec |
| HW2-12 | 2026-12-25 | First live run with `gemini-3.5-flash-lite` | `edits: [{ find: "<img src=\"post.jpg\" />", ... }]` | The model has no tool to read the file and invented its markup; the edit fails, and the approval prompt only said "no diff" | Prompt tells it to call the tool with `file` only; a failed preview now prints its error (`src/agent/run.ts`) | Live run in the terminal; `npm test` | this commit |

## Checked and confirmed (not hallucinations)

- `isStepCount(15)` and `toolApproval: { tool: 'user-approval' }` exist in `ai` 7.1.15 exactly as slides 20 and 27 show.
- `experimental_toolApprovalSecret` signs approval requests; a forged approval is rejected with
  `InvalidToolApprovalSignatureError` (`agent.test.ts` "rejects a forged approval").
- `server.registerTool` with Zod `inputSchema`/`outputSchema` and `structuredContent` is the MCP SDK v2 API (slide 26).

## HW2-11 — Import verification

- The default scan path still referred to the archive's `hw1` folder. The config, example and test now point to the sibling Homework 1 folder.
- The file-symlink test failed with `EPERM` on Windows. It now uses a directory junction on Windows and a directory symlink elsewhere.
- The full Vitest suite passed after the change, including the path-escape test.
