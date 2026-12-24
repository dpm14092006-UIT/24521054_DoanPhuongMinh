# Lab 06 — Homework 2: Custom Web-Dev MCP Server & Self-Healing QA Agent

An MCP server (spec 2026-07-28, SDK v2) with three typed tools for web developers, and a bounded AI agent that
uses them to find secret leaks and fix WCAG 2.2 AA problems, with a human approving every file change.

Slides: 20 (requirements) and 31 (code contract), plus the Sprint 3 contracts on slides 26–27.

## Requirement map

| Slide requirement | Where | Proof (test) |
| --- | --- | --- |
| Tool 1 `scan_env_secrets`: read-only AST + regex scan for exposed keys, unmasked tokens, uncommitted `.env` files | `src/tools/scanEnvSecrets.ts`, `src/tools/secretRules.ts` | `tests/unit/scanEnvSecrets.test.ts` |
| Tool 2 `audit_wcag_route`: Playwright accessibility tree inspection for WCAG 2.2 AA | `src/tools/auditWcag.ts`, `src/tools/ariaSnapshot.ts` | `tests/unit/audit.test.ts`, `tests/e2e/broken-page.spec.ts` |
| Tool 3 `propose_a11y_patch` [MUTATING]: unified diff, human approval required | `src/tools/proposeA11yPatch.ts`, `src/tools/a11yFixers.ts` | `tests/unit/proposeA11yPatch.test.ts`, `tests/unit/a11yFixers.test.ts` |
| Permissions: `readOnlyHint: true / true / false` | tool `annotations` | `tests/integration/mcpServer.test.ts` |
| `outputSchema` + `structuredContent`, `isError: true` on recoverable failures (slide 28 C, slide 26) | `src/lib/toolResult.ts` | `mcpServer.test.ts` |
| `ToolLoopAgent` with `stopWhen: isStepCount(15)` | `src/agent/qaAgent.ts` | `tests/integration/agent.test.ts` (runaway loop stops at 15) |
| `toolApproval: { propose_a11y_patch: 'user-approval' }` | `src/agent/qaAgent.ts`, `src/agent/session.ts` | `agent.test.ts` (no write before yes, denial keeps file, forged approval rejected) |
| stdio logs only on stderr | `src/lib/log.ts`, `src/server.ts` | `tests/integration/transports.test.ts` (every stdout line is JSON-RPC) |
| Streamable HTTP validates `Origin` (403) and binds `127.0.0.1` | `src/httpServer.ts` | `transports.test.ts` |
| `AGENTS.md` at the repository root | `AGENTS.md` | — |
| AI hallucination log (slide 29) | `AI_FAILURE_AUDIT.md` | — |

## Structure

```
hw2/mcp-dev-agent/
├── AGENTS.md                  # rules for AI coding agents (verification pipeline, forbidden patterns)
├── AI_FAILURE_AUDIT.md        # plausible-but-wrong AI code found while building this
├── .env.example               # every setting, with safe defaults
├── secret-allowlist.json      # reviewed public keys (fingerprints only)
├── fixtures/broken-page/      # demo page with deliberate WCAG problems
├── src/
│   ├── config.ts              # env contract (Zod), read once at startup
│   ├── mcpServer.ts           # McpServer + registerTool x3 (no transport)
│   ├── server.ts              # stdio entry (default)
│   ├── httpServer.ts          # Streamable HTTP entry (127.0.0.1, Origin/Host checks)
│   ├── lib/                   # stderr logger, path guard, secret masking, tool results
│   ├── tools/                 # the 3 tools + secret rules + ARIA parser + a11y fixers
│   └── agent/                 # ToolLoopAgent, approval loop, MCP stdio client, CLI runner
├── scripts/                   # sandbox, static server, scan and audit CLIs (no MCP)
└── tests/
    ├── unit/                  # tools, fixers, parser, config, helpers
    ├── integration/           # MCP protocol, stdio, HTTP, agent + scripted model, CLIs
    └── e2e/                   # Playwright browser test of the full audit -> patch -> audit loop
```

## Setup

Requires Node.js 22.12 or newer.

```bash
npm install
npx playwright install chromium   # browser for audit_wcag_route and the E2E test
cp .env.example .env              # Windows: copy .env.example .env
```

Only `GOOGLE_GENERATIVE_AI_API_KEY` needs a value (for the agent). Get one at https://aistudio.google.com/apikey.

| Variable | Default | Meaning |
| --- | --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | — | Gemini key for `npm run agent` |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Any Gemini model your key can use |
| `SCAN_ROOT` | `../../homework-1` | Folder `scan_env_secrets` may read (Homework 1 in the `lab06/` layout) |
| `PATCH_ROOT` | `.sandbox/broken-page` | The only folder `propose_a11y_patch` may write |
| `AUDIT_ALLOWED_ORIGINS` | `http://127.0.0.1:5180,http://localhost:5173` | Origins `audit_wcag_route` may open |
| `SECRET_ALLOWLIST` | `secret-allowlist.json` | Reviewed public keys (e.g. a Firebase web key), reported as info |
| `CHROME_PATH` | — | Use an installed Chrome instead of Playwright's Chromium |
| `MCP_HTTP_PORT` | `3333` | Port for `npm run server:http` |
| `MCP_ALLOWED_ORIGINS` | `http://127.0.0.1,http://localhost` | Browser Origins the HTTP transport accepts (port-agnostic) |

## Run

### Verify everything (no keys needed)

```bash
npm run typecheck && npm run lint && npm test && npm run build
npx playwright test               # browser E2E
```

### Each tool without the agent

```bash
npm run scan                      # scans SCAN_ROOT; exit 1 if anything critical
npm run scan -- client/src server/src
npm run sandbox                   # fresh copy of the broken page in .sandbox/
npm run serve                     # http://127.0.0.1:5180 (leave it running)
npm run audit:route               # in a second terminal: lists the WCAG violations
```

### The QA agent (needs the Gemini key)

Terminal A: `npm run sandbox` then `npm run serve`.
Terminal B:

```bash
npm run audit:route               # BEFORE: 7 expected (6 from axe incl. contrast, 1 heading skip from the tree)
npm run agent                     # every patch shows its diff, then asks "Apply this patch? (y/N)"
npm run audit:route               # AFTER: 0 violations
```

Run `npm run sandbox` again and answer `n` to the patch: the file stays unchanged and the agent reports what is
left. That run shows the human-in-the-loop gate.

### Use the server from an MCP client

stdio (Claude Desktop, VS Code, Cursor, MCP Inspector):

```json
{
  "mcpServers": {
    "lab06-hw2": { "command": "npx", "args": ["tsx", "src/server.ts"], "cwd": "<path to hw2/mcp-dev-agent>" }
  }
}
```

Streamable HTTP: `npm run server:http`, then connect to `http://127.0.0.1:3333/mcp`.

## How the safety rules are enforced

- **Bounded loop**: `stopWhen: [isStepCount(15), sessionBudgetReached]`. The second condition shares one budget across
  the calls that resume after an approval, so a whole session never passes 15 steps.
- **Human approval**: `toolApproval: { propose_a11y_patch: 'user-approval' }` makes the agent stop and return a
  `tool-approval-request`. `runQaSession` asks the human, then replies with a `tool-approval-response`. The runner first
  shows the exact diff with a `dryRun` call. Approval requests are HMAC-signed (`experimental_toolApprovalSecret`),
  so a forged "approved" message is rejected.
- **Least privilege**: scan root, patch root and origin allow-lists come from the environment at startup; no tool
  argument can widen them. Paths are resolved with a guard against `../`, absolute paths and symlinks. The audit
  browser blocks requests to other origins and re-checks the URL after redirects.
- **Only three tools reach the model**, even if a connected MCP server exposes more (`pickAllowedTools`).
- **No secret ever leaves the scanner**: values are masked (`AKIA****** (20 chars)`); the allow-list stores a 12-hex
  SHA-256 fingerprint, never the key.
- **Clean stdio**: the server writes logs with `process.stderr.write`; ESLint forbids `console.log` in `src/`.
- **HTTP transport**: listens on `127.0.0.1` only, answers 403 to foreign `Origin` headers and to non-loopback `Host`
  headers (DNS rebinding), stateless (a new server per request), 1 MB body limit.

## Tests

`npm test` runs 82 Vitest tests offline in a few seconds:

- **Unit**: secret rules, AST and `.env`/git checks, masking, path guard, config validation, ARIA snapshot parser,
  report merging, origin allow-list, every a11y fixer (HTML and JSX), contrast maths, patch writing, dry run,
  concurrency.
- **Integration**: the real MCP server through the SDK client (tool list, annotations, schemas, errors); a raw stdio
  child process (stdout must be pure JSON-RPC); the HTTP transport (403, 405, 127.0.0.1, full SDK flow); the agent with
  a scripted language model (approval gate, denial, forged approval, 15-step cap, tool filtering) over in-memory and
  real stdio connections; the CLIs.
- **Browser stand-in**: integration tests run the real axe-core inside jsdom instead of Chromium, so they need no
  browser. jsdom has no layout, so colour contrast is only checked by the Playwright E2E test.

`npx playwright test` serves the sandbox page and runs the real Chromium audit before and after the patch.

## Limits

- The fixers are deterministic and conservative. Guessed values (alt text from a file name, a generic button name,
  a darker colour) are named in the change list so you can judge them in the diff before approving.
- Colour contrast fixes cover inline `style` attributes and `<style>` rules with an explicit colour; colours that
  come from external CSS files or CSS variables are reported by the audit but not patched.
