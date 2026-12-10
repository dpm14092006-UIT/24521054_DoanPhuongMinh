# Week 3 submission work breakdown

Each milestone is intended to be one reviewable Git commit.

| Commit | Scope | Status |
| --- | --- | --- |
| 1. `chore(week3): scaffold React 19 submission` | Vite app, project rules, task map, homework folders | Complete |
| 2. `feat(week3): add semantic developer card` | Sprint 1 DeveloperCard and SkillBadge, zero divs | Complete |
| 3. `feat(week3): add derived scientist directory` | Sprint 2 filters, sorting, deletion and reset | Complete |
| 4. `feat(week3): add PUBG VN telemetry component` | Sprint 3 squad telemetry with explicit simulation status | Complete |
| 5. `feat(hw1): add drum pad data and keyboard controls` | W/A/S/D/J/K/L mapping, `e.code`, repeat guard, focus isolation and release | Complete |
| 6. `feat(hw1): add sample audio engine and dBFS meter` | Seven sample assets and their source/license attribution (Web Audio hook is in step 5) | Complete |
| 7. `feat(hw1): build accessible production drum studio` | Pad UI, hit history, live output, responsive and reduced-motion styles | Complete |
| 8. `test(week3): verify submission and document AI audit` | Integrate homework views, run browser/keyboard checks, archive Lighthouse evidence and finish submission docs | Complete |

## Scope note

The supplied task specification contains the complete HW1 drum kit brief. Sprint components are included because they are named in the supplied final-submission checklist. HW3 now follows the KRAFTON × PUBG Vietnam Arena brief in `src/homeworks/KraftonPubgVnArena/`.

## HW3 — KRAFTON × PUBG Vietnam Arena

Implementation slices are committed on `codex/week3-submission`; the final verification commit also records the integrated HW3 page and audit.

| Commit | Scope | Status |
| --- | --- | --- |
| `feat(hw3): add PVS drop phases and anti-drift timer` | Domain contract, four phases, server offset, absolute-time countdown, visibility resync and cleanup | Complete |
| `feat(hw3): add idempotent optimistic drop claims` | Vite mock API, atomic in-memory decrement, idempotency and HTTP 409 reconciliation | Complete |
| `feat(hw3): add squad standings and virtual kill feed` | Four squads, search/sort and virtualized 10,000-event feed | Complete |
| `test(week3): verify submission and document AI audit` | Integrated responsive HW3 page, current-stock idempotent replay, regression tests and `AI_FAILURE_AUDIT.md` | Complete |
