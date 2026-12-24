# Exercise 2.2 · MongoDB Change Streams & Token-Verified Chat

## Steps completed

1. Added a normalized `Message` model with room, Firebase UID, sender name, role, text, and timestamps.
2. Added a chat write route that requires a verified Firebase ID token and validates room and message content before inserting.
3. Added a Change Stream that listens only for inserts, broadcasts stable message IDs through Pusher, resumes from the last event token, and reconnects with capped exponential backoff.
4. Added a Firebase-authenticated frontend request and a room workspace whose realtime subscription is owned by Exercise 2.1's `useRealtimeRoom` hook.
5. The sender adds the server response optimistically; the reducer deduplicates the matching Change Stream event by `_id`.

## Service requirements

Set `FIREBASE_SERVICE_ACCOUNT_JSON` on the server or configure Google Application Default Credentials. Configure the Firebase browser app and Pusher keys in `.env`. MongoDB must be a replica set (MongoDB Atlas works) for Change Streams. Pusher channels in this classroom version are public; use private channels plus authorization for private rooms.

The API intentionally omits chat history. Messages loaded in the current room arrive live; refreshing does not fetch prior messages.

Ảnh (chỉ lưu trên máy): `exercise-2.2.jpg`
