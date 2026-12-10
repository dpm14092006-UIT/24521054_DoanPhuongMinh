# Week 3 submission

React 19 workspace for the three Week 3 sprints and the three homework demos listed in the submission checklist.

## Run it

```powershell
npm install
npm run dev
```

Use the navigation bar to switch between the sprint overview, HW1 Drum Machine, HW2 Grand Piano 88, and HW3 KRAFTON PUBG Vietnam Arena.

## Verify it

```powershell
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort
```

With the production preview running, `npm run test:devtools` launches headless Chrome through the Chrome DevTools Protocol and checks keyboard events, text/IME isolation, pad release, the PVS drop API/claim flow, and the 88-key count.

The Lighthouse CLI report is in [`reports/lighthouse.report.html`](./reports/lighthouse.report.html) with its JSON source beside it. The recorded mobile run scored 100 in Performance, Accessibility, Best Practices, and SEO. Scores depend on the Chrome/Lighthouse version and runtime environment.

## Project layout

- `src/components/` holds DeveloperCard, ScientistDirectory, and the Sprint 3 telemetry component.
- `src/homeworks/DrumMachine/` contains the seven-pad production studio, keyboard/audio hooks, and tests.
- `src/homeworks/GrandPiano88/` contains the 88-key polyphonic synthesizer and FIFO sequencer.
- `src/homeworks/KraftonPubgVnArena/` contains the PVS airdrop, leaderboard, and virtual kill feed demo.
- `server/pubgArenaApi.js` supplies in-memory demo drops in Vite dev and preview. It is not a production backend.

All PUBG/VN match and reward data is simulated. The telemetry component supports an optional `VITE_PUBG_TELEMETRY_ENDPOINT`; no live KRAFTON credential or live feed is included.

Drum sample attribution and license details are in [`public/sounds/README.md`](./public/sounds/README.md). Review [`project-rules.md`](./project-rules.md), [`TASK_DECOMPOSITION.md`](./TASK_DECOMPOSITION.md), and [`AI_FAILURE_AUDIT.md`](./AI_FAILURE_AUDIT.md) before submission.
