# AI FAILURE AUDIT
## KRAFTON × PUBG Vietnam Arena — HW3

### AI usage declaration

AI assistance was used to translate the brief into React components and to review timer, claim, filtering, and virtualization logic. The snippets below are failure patterns considered during that review. They are not presented as bugs observed in a live KRAFTON system.

## Bug 1 — Countdown drifts when timer callbacks are throttled

### AI-suggested failure pattern

```js
setInterval(() => setSeconds((seconds) => seconds - 1), 1000);
```

### Problem and reproduction

This assumes the browser calls the interval every second. Background tabs can delay timer callbacks, so missed ticks leave the countdown behind wall time. In the regression test, the fake wall clock jumps forward 90 seconds while the tab has not ticked; dispatching `visibilitychange` must immediately produce the remaining time from the target epoch.

### Correction

`usePubgAirdropTimer` recalculates `Math.max(0, targetEpochMs - (Date.now() + serverOffsetMs))`. It resyncs when the document becomes visible and cleans up its timeout and listener on unmount.

### Verification

- `usePubgAirdropTimer > recalculates from the epoch when a background tab becomes visible`
- `usePubgAirdropTimer > applies the server clock offset and never returns a negative value`

## Bug 2 — A state-only lock allows duplicate claims

### AI-suggested failure pattern

```js
if (isPending) return;
setIsPending(true);
await claimApi(dropId);
```

### Problem and reproduction

React state updates are scheduled. Two rapid calls can both read the same `isPending === false` value before the next render, sending duplicate requests. The regression test invokes the claim handler twice in one `act` before the pending request resolves; only one `fetch` call should be made.

### Correction

`useOptimisticClaim` acquires a `useRef(new Set())` lock synchronously before starting the request and releases it in `finally`. The button state remains useful feedback, while the ref is the request guard.

### Verification

- `useOptimisticClaim > uses a synchronous in-flight lock to ignore a second rapid claim`

## Bug 3 — Blindly adding stock after HTTP 409 desynchronizes inventory

### AI-suggested failure pattern

```js
if (response.status === 409) {
  setStock((stock) => stock + 1);
}
```

### Problem and reproduction

The server may report zero remaining because another client claimed the last item. Starting at stock 1 and adding one on conflict incorrectly displays 2. The regression test returns HTTP 409 with `remainingStock: 0` and checks the resulting stock.

### Correction

The client treats the 409 response's `remainingStock` as authoritative and replaces its optimistic value. For an ambiguous network failure, it fetches the current arena snapshot before choosing a fallback.

### Verification

- `useOptimisticClaim > reconciles HTTP 409 to the server stock instead of blindly adding one`

## Additional performance check

`VirtualKillFeed > keeps the rendered row count bounded for 10,000 events` confirms that the full mock dataset can be filtered while only a small viewport window and overscan are mounted in the DOM.

On 12 Nov 2026, local API smoke runs observed `200` for a claim, `200` for an idempotent replay without a second stock deduction (including a replay after another claim, which returned current stock `10`), and `409` with server stock `0` after the VIP stock was exhausted.

## Reflection

The first implementation choice in each case can look correct during an ordinary one-click, foreground-tab demo. The failure appears under throttling, near-simultaneous events, or server/client disagreement. Absolute timestamps, a synchronous in-flight guard, server-authoritative stock reconciliation, and a bounded virtual window make those constraints explicit and testable.
