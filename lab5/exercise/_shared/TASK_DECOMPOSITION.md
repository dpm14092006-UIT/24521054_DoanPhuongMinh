# Lab 5 Task Decomposition

## Scope

Implements all eight numbered in-class Exercises and connects them through Sprints 1–3. The course slides label Homeworks 1–3 as take-home capstones distinct from these Exercises; they are outside the `exercise/` tree requested here.

## Sequence

| Step | Work | Commit |
| --- | --- | --- |
| 0 | Isolated Vite/Express workspace and project rules | `chore(lab5): scaffold isolated exercise workspace` |
| 1 | Exercise 0.1 — pure reducer and split Context | `feat(lab5): add pure reducer and split context` |
| 2 | Exercise 0.2 + Sprint 1 — responsive dashboard and derived pagination | `feat(lab5): add derived evidence dashboard` |
| 3 | Exercise 1.1 — vertical reels and guarded autoplay | `feat(lab5): add vertical reels playback lifecycle` |
| 4 | Exercise 1.2 + Sprint 2 — Express/Mongoose endorsements and reels API | `feat(lab5): add atomic reel endorsements` |
| 5 | Exercise 2.1 — Firebase modular auth and Pusher lifecycle | `feat(lab5): add firebase auth and realtime room hook` |
| 6 | Exercise 2.2 — verified chat API and Change Stream broadcast | `feat(lab5): add token-verified change-stream chat` |
| 7 | Exercise 3.1 — read-only WebMCP evidence tool | `feat(lab5): expose read-only evidence webmcp tool` |
| 8 | Exercise 3.2 + Sprint 3 — consent UI, discovery files, integrated chat | `feat(lab5): add consent-aware agent chat tools` |

## External service requirements

- MongoDB Change Streams need a replica-set deployment such as MongoDB Atlas.
- Firebase Google sign-in and server token verification require the matching public web config and server credentials.
- Real-time Pusher delivery needs matching browser key/cluster and server app credentials.
- These credentials are intentionally absent from Git. UI fallback content is synthetic.

## Implementation state

All eight Exercise modules are implemented in their own folders. Sprint 1 composes Exercises 0.1–0.2, Sprint 2 connects the reels frontend to the endorsement API, and Sprint 3 joins authenticated chat, Change Streams, Pusher, and consent-gated WebMCP tools.

The production frontend build completes, the server modules pass Node syntax checks, and `npm audit --omit=dev` reports zero vulnerabilities. No test suite was added or run. External service behavior and the browser-only checkpoints below remain unverified until configured and performed manually.

## Manual evidence still needed after service setup

- React DevTools Profiler: confirm `ThemeToggle` stays out of page-shift commits.
- Browser network panel: confirm a single room connection across at least 20 messages and cleanup on room switch.
- MongoDB Atlas: run concurrent endorsement requests and confirm all increments persist.
- Firebase/Pusher credentials: verify sign-in, 401/400/201 chat cases, and cross-tab delivery.
- Supported Chrome build with WebMCP enabled: confirm tool discovery, read-only search, user rejection, and user approval.
- Lighthouse/keyboard review: record actual accessibility results rather than assuming the target score.
