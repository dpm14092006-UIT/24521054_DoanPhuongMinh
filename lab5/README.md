# Lab 5 · Evidence Platform

This project completes the eight in-class Exercises and combines their results in the three Sprint deliverables. The three take-home Homeworks are separate capstones in the supplied course material, so they are not represented as Exercises here.

Each directory under `exercise/` contains the implementation for one numbered Exercise. The shared Vite app and Express server compose those implementations into one runnable project, matching the assignment's inheritance model.

## Run

Use Node.js 22 or later. Copy `.env.example` to `.env`, fill in only the services you have configured, then run:

```powershell
npm install
npm run dev:all
```

Open the Vite URL printed in the terminal. The dashboard and local reels preview work without external accounts. MongoDB, Firebase, and Pusher features become live when their server and browser environment variables are configured. The demo uses synthetic records and generated preview motion; it does not claim to contain verified player telemetry.

## Exercises

| Folder | Exercise |
| --- | --- |
| `exercise/exercise-0.1-split-context/` | Pure reducer and split Context |
| `exercise/exercise-0.2-derived-pagination/` | Derived pagination and container queries |
| `exercise/exercise-1.1-vertical-reels/` | Scroll-snap reels and IntersectionObserver lifecycle |
| `exercise/exercise-1.2-atomic-endorse/` | Express 5, Mongoose 8, atomic `$inc` |
| `exercise/exercise-2.1-auth-realtime/` | Firebase modular auth and leak-free Pusher hook |
| `exercise/exercise-2.2-change-stream-chat/` | Token-verified chat API and MongoDB Change Stream |
| `exercise/exercise-3.1-readonly-webmcp/` | Read-only evidence search tool |
| `exercise/exercise-3.2-consent-agent-discovery/` | Consent gate, `llms.txt`, and modern UI |

Read each folder's `README.md` in order. Root-level setup and verification notes are in `TASK_DECOMPOSITION.md` and `project-rules.md`.
