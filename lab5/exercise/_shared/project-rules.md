# Project Rules

## Architecture

- Keep `appReducer(state, action)` pure; perform browser and network effects in components, hooks, or server modules.
- Separate read-only state subscriptions from dispatch subscriptions.
- Derive filters, page counts, and visible slices during render. Do not mirror derived arrays into state with an Effect.
- Give each Exercise its own folder. The root app composes the Exercise modules in order.
- Keep Pusher and Firebase Admin secrets on the server. Browser `VITE_*` values are public configuration only.
- Require a verified Firebase ID token for chat writes. Treat user-entered text and streamed messages as untrusted content.
- Use MongoDB `$inc` for endorsements and MongoDB Change Streams for persisted chat events.
- Keep each realtime effect tied to its room and clean up its channel and connection on room change or unmount.
- Obtain explicit user approval before an agent tool sends a message.

## Data and evidence

- Seed content is synthetic and for UI development only. Never describe it as verified esports telemetry.
- Only place licensed or user-owned video files in `public/videos/` and reference them from the database.
- Do not invent AI failures or mark unrun checks as verified in `AI_FAILURE_AUDIT.md`.

## Changes and commits

- Commit one scaffold or Exercise at a time with a focused message.
- Do not stage files outside `lab5/` for Lab 5 commits.
