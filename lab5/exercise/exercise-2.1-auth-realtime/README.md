# Exercise 2.1 · Firebase Modular Auth & Leak-Free Pusher

## Steps completed

1. Added Firebase's modular Web SDK configuration from public `VITE_FIREBASE_*` values.
2. Added Google sign-in, sign-out, and an auth-state subscription that is removed on unmount.
3. Added `useRealtimeRoom(roomId)`. The effect depends on the selected room and stable reducer `dispatch`, binds one `chat-message` handler, and removes the handler, channel subscription, and Pusher connection during cleanup.
4. Pusher client key and cluster are public browser configuration. App ID and secret stay in server-only environment variables and are never referenced by frontend code.

## Configuration

Set the browser Firebase values and `VITE_PUSHER_KEY` / `VITE_PUSHER_CLUSTER` in `.env`. Set the matching Pusher app values on the server. The login control stays disabled with a clear setup message when Firebase browser config is absent. Pusher is not constructed when its browser config is absent.

The Sprint 3 network-panel check still needs a real configured Pusher app and a manual run in the browser.

Ảnh (chỉ lưu trên máy): `exercise-2.1.jpg`
