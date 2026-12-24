# AI_FAILURE_AUDIT.md — Lab 06 Homeworks (index)

Slide 29 asks for every AI hallucination with its date, context, broken excerpt and remediation. Each homework
keeps its own log next to the code it fixes:

| Homework | Log | Entries | Highlights |
| --- | --- | --- | --- |
| HW1 | [`homework-1/AI_FAILURE_AUDIT.md`](homework-1/AI_FAILURE_AUDIT.md) | 10 | shared-folder Cloudinary signature (asset takeover), verify state not persisted, `fetch` has no upload progress, missing `res.ok`, Mongoose 8 driver CVE |
| HW2 | [`homework-2/mcp-dev-agent/AI_FAILURE_AUDIT.md`](homework-2/mcp-dev-agent/AI_FAILURE_AUDIT.md) | 10 | `page.accessibility.snapshot()` no longer exists, `toolApproval` key that gates nothing, dropped tool results after approval, hard-coded "clean" scan |
| HW3 | [`homework-3/AI_FAILURE_AUDIT.md`](homework-3/AI_FAILURE_AUDIT.md) | 10 + OPS-01 | CI pinned to Node 20, Mongoose 8 CVE, unconditional Sentry init, hallucinated Sentry option, CLS layout shift |

Common thread: the slide code contracts were treated as AI output to verify, not as truth. Each fix is backed by a
test that failed before it (or by `npm audit` / the linter), listed in the "Proof" column of each log.
