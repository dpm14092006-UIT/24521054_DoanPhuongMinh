# AI_FAILURE_AUDIT.md — Lab 06 Homeworks (index)

Slide 29 asks for every AI hallucination with its date, context, broken excerpt and remediation. Each homework
keeps its own log next to the code it fixes:

| Homework | Log | Entries | Highlights |
| --- | --- | --- | --- |
| HW1 | [`homework-1/AI_FAILURE_AUDIT.md`](homework-1/AI_FAILURE_AUDIT.md) | 11 | shared-folder Cloudinary signature (asset takeover), verify state not persisted, `fetch` has no upload progress, missing `res.ok`, Mongoose 8 driver CVE |
| HW2 | [`homework-2/mcp-dev-agent/AI_FAILURE_AUDIT.md`](homework-2/mcp-dev-agent/AI_FAILURE_AUDIT.md) | 10 | `page.accessibility.snapshot()` no longer exists, `toolApproval` key that gates nothing, dropped tool results after approval, hard-coded "clean" scan |
| HW3 | [`homework-3/AI_FAILURE_AUDIT.md`](homework-3/AI_FAILURE_AUDIT.md) | 10 + OPS-01 | CI pinned to Node 20, Mongoose 8 CVE, unconditional Sentry init, hallucinated Sentry option, CLS layout shift |

Common thread: the slide code contracts were treated as AI output to verify, not as truth. Each fix is backed by a
test that failed before it (or by `npm audit` / the linter), listed in the "Proof" column of each log.

## Tracked env file in Homework 3

- **Wrong output:** the first version committed `homework-3/client/.env.e2e`. It held no secrets, but the repository rules forbid committing `.env` files and slide 33 penalises committed secrets.
- **Fix:** the E2E settings now come from `webServer.env` in `playwright.config.ts`; the file and its `.gitignore` exception were removed. Playwright: 28/28.
