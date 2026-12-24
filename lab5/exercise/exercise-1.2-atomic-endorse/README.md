# Exercise 1.2 · Express 5 & Mongoose 8 Atomic `$inc`

## Steps completed

1. Added a timestamped `EvidenceReel` schema with numeric, non-negative `endorsements`.
2. Added `GET /api/v2/reels` and `PATCH /api/v2/reels/:id/endorse`.
3. The persisted path validates the Mongo ID and uses `findByIdAndUpdate()` with `$inc`; simultaneous requests do not read and rewrite the same stale counter value.
4. On a configured but empty database, the server seeds clearly marked synthetic records so the feed can be used immediately.
5. Added an in-memory demo fallback for running the interface without external service credentials. It is ephemeral and is never described as a persisted or verified endorsement.

## Run with MongoDB

Set `MONGODB_URI` in `lab5/.env` to a replica-set MongoDB URI. The root server script starts Express on port 5000. MongoDB Atlas or another replica set is required for Exercise 2.2 Change Streams.

## Sprint 2 checkpoints

The Reels feed calls the PATCH route. After configuring MongoDB, check that off-screen cards pause during scrolling and submit concurrent requests against one persisted reel; compare the final count with the number of successful responses.

Ảnh (chỉ lưu trên máy): `exercise-1.2.jpg`
