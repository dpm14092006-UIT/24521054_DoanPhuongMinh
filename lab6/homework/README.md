# Lab 06 — Homeworks 1–3

The latest local checks and fixes are recorded in [VERIFICATION.md](VERIFICATION.md).

Written from the Lab 6 slides (spec slides 19–21, code contracts 30–32, rubric 33).

| Folder | Homework | Start here |
| --- | --- | --- |
| [`homework-1/`](homework-1/README.md) | #JusticeForHimassTanVuu media social platform: React 19 feed, Stories, signed Cloudinary upload with progress, Firebase 401 guard, Pusher delta sync | `homework-1/README.md` |
| [`homework-2/`](homework-2/README.md) | Custom web-dev MCP server v2 (`scan_env_secrets`, `audit_wcag_route`, `propose_a11y_patch`) + ToolLoopAgent (15 steps, human approval) | `homework-2/mcp-dev-agent/README.md` |
| [`homework-3/`](homework-3/README.md) | Man Dan FC losing-streak and 2nd-from-bottom tracker, GitHub Actions CI, Sentry RUM + Web Vitals | `homework-3/README.md` |

Shared at the root: [`AGENTS.md`](AGENTS.md) (agent rules for the whole folder), [`AI_FAILURE_AUDIT.md`](AI_FAILURE_AUDIT.md)
(index of the three audit logs) and [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) (typecheck, ESLint, Vitest,
build and Playwright for every package, plus secret/Heroku/GridFS hygiene checks). Its paths are relative to the
course repository root.

## Verification

Each homework README has a checklist; its three screenshots are kept locally, not in git. Counts (24 Dec 2026, Windows, Node 24.15.0):

| Package | Vitest | Playwright |
| --- | --- | --- |
| homework-1 server / client | 46 / 49 | 10 |
| homework-2/mcp-dev-agent | 82 | 2 |
| homework-3 server / client | 104 / 52 | 28 |

The homework-1 server suite sometimes crashes on Windows with exit code 3221226505 (a native worker crash, cause unknown); a rerun passes.

## Needs your own accounts (not verifiable offline)
MongoDB Atlas, Firebase Auth (Email/Password + a service account), Pusher Channels, Cloudinary, Google AI Studio
(HW2 agent run), Sentry DSN and the Vercel/Render deploys (HW3 live URL and Lighthouse). Every package ships an
`.env.example`; tests use in-memory stores, fake token verifiers and scripted models, so they need none of these.
Never commit the real `.env` files or `firebase-service-account.json` (slide 33: −20 points).
