# KRAFTON × PUBG Vietnam Arena — HW3

React 19 implementation of the PVS Finals ticket and G-Coin airdrop brief. This is a local learning demo with mock match data and an in-memory claim API; it is not an official KRAFTON service and does not process real payments.

## Run

From `week3/`:

```bash
npm install
npm run dev
```

The Vite server serves the client and these demo endpoints:

- `GET /api/drops` returns the current in-memory stock and server epoch.
- `POST /api/drops/:id/claim` accepts an `Idempotency-Key`, reserves one unit, and returns HTTP 409 with the authoritative stock when the drop is unavailable.

The inventory resets when the dev or preview server restarts. To create a production bundle, run `npm run build`. To run the regression suite, run `npm test`.

## Features

- `usePubgAirdropTimer` calculates from `targetEpochMs - (Date.now() + serverOffsetMs)`, resyncs on `visibilitychange`, and cleans up its timeout and event listener.
- Drops show `WARMUP`, `AIRDROP_LIVE`, `LOOTED_OUT`, and `EXPIRED`; VND prices use `Intl.NumberFormat('vi-VN')`.
- `useOptimisticClaim` deducts stock immediately, blocks duplicate in-flight clicks with a synchronous `Set` lock, reconciles HTTP 409 from the server response, and uses an idempotency key.
- Replaying an idempotent claim returns the original receipt plus the latest stock snapshot, so an older retry cannot overwrite a newer inventory count.
- The leaderboard includes The Expendables, Cerberus Esports, Roy Esports, and AGG with name filtering and WWCD, placement, kill, and total point sorting.
- The 10,000-event kill feed filters by squad, player, victim, or weapon and only mounts the visible rows plus a small overscan window.
- The mock API performs stock check and decrement synchronously in its event-loop handler, so two requests for the last unit cannot both succeed.

## Structure

- `components/`: airdrop card, leaderboard, and virtual kill feed.
- `hooks/`: anti-drift timer and optimistic inventory claim.
- `services/pubgApi.js`: browser API client and HTTP error mapping.
- `data/`: four mock squad standings and deterministic 10,000-row kill feed.
- `utils/`: drop phase and Vietnamese formatting helpers.
- `server/pubgArenaApi.js`: Vite dev/preview mock endpoints.
- `AI_FAILURE_AUDIT.md`: reviewed failure patterns, fixes, and regression evidence.
