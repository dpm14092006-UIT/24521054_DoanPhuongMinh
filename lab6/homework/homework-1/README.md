# Homework 1 — #JusticeForHimassTanVuu Media Social Platform

Full-stack evidence feed: React 19 + TypeScript strict client with an incident Stories carousel, WCAG 2.2 AA
post cards and a native `FormData` direct upload with a live progress bar; Express 5 + Mongoose API (Mongoose 9: same schema API as the Mongoose 8 contract, see audit HW1-09) that
issues 1-hour Cloudinary upload signatures behind a Firebase ID-token guard and pushes Pusher delta events.

Slides: 19 (spec) and 30 (code contract). Rubric rows: "Media Social Architecture & Type Safety" and
"Signed Media Upload & Backend Security".

## Checklist và hình (slide 19, 30)
Hình 1 chạy với đăng nhập Google qua Firebase, Firebase Admin, Cloudinary và Pusher thật, MongoDB 8 trong Docker (không phải Atlas). Test tự động vẫn dùng bản giả lập.

- [x] React 19, Stories, post card có `aria-pressed`, upload có thanh tiến độ và thẻ optimistic, console không lỗi
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/01-feed-stories-upload.png`

- [x] 401 khi thiếu/sai token, Zod 400, chữ ký 1 giờ, magic bytes, index `createdAt`
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/02-bao-mat-backend.png`

- [x] typecheck, lint, Vitest, Playwright + axe
Hình (chỉ lưu trên máy, không đưa lên GitHub): `screenshots/03-typecheck-lint-test-e2e.png`

- [ ] Chưa thử với Atlas, chưa có link deploy
- Lỗi đã biết: trên Windows + Node 24.15, `npm test` của server thỉnh thoảng dừng với mã 3221226505 (tiến trình worker của Node crash, không phải test sai). Chạy lại thì qua; chưa tìm ra nguyên nhân.

## Architecture

```
Browser (React 19, Vite)                         Express 5 API (server/)                 Cloud
──────────────────────────                       ───────────────────────                 ─────
EvidenceUploadForm ── POST /api/v2/media/sign ──▶ requireAuth (Firebase, 401)
   │  (mimeType, size, purpose)                   Zod SignRequestSchema (400)
   │◀──── { uploadUrl, params, signature, ttl:3600 } ◀── api_sign_request(secret)
   │
   └── XHR + FormData (progress) ───────────────────────────────────────────────▶ Cloudinary
   │◀────────────────────────────── secure_url ◀───────────────────────────────── (lab6-hw1/<uid>/posts)
   │
   └── POST /api/v2/posts {caption, mediaUrl} ──▶ requireAuth → Zod → isOwnedUrl → Post.create ─▶ MongoDB Atlas
                                                  publish 'hw1-posts'/'inserted' (one doc) ─────▶ Pusher
useSocialFeed ◀── Pusher delta (Zod safeParse, dedupe by _id) ◀───────────────────────────────── Pusher
```

* Only CDN URLs and verified `authorUid`s are stored; file bytes never pass through the API (except the
  optional Multer fallback route below).
* The API secret, Pusher secret and Firebase service account stay on the server; the client bundle is
  checked for leaks (`grep` in CI).

## Contract checklist

| Requirement (slides 19 / 30 / 33) | Where |
| --- | --- |
| React 19 `createRoot`, StrictMode, TS strict, Zod on every input | `client/src/main.tsx`, `client/src/types/*`, `tsconfig.app.json` |
| Stories carousel | `client/src/components/StoriesCarousel.tsx`, `server/src/routes/stories.ts` (24 h TTL index) |
| Post cards: semantic `<button>`, `aria-pressed`, stable `_id` keys, lazy images, zero console warnings | `EvidencePostCard.tsx`, `PostStream.tsx`, e2e "logs no console warnings" |
| Native `FormData` upload with real-time progress + optimistic card | `client/src/lib/directUpload.ts`, `EvidenceUploadForm.tsx`, `lib/feedState.ts` |
| Pusher delta sync, cleanup, duplicate prevention (incl. HTTP/Pusher race) | `hooks/useRealtimeChannel.ts`, `hooks/useSocialFeed.ts`, `lib/feedState.ts` |
| Express 5 async handlers, central error handler | `server/src/app.ts`, `server/src/middleware/errors.ts` |
| Mongoose Post schema (v9, contract asks v8: audit HW1-09), `timestamps: true`, `{ createdAt: -1 }` + `{ authorUid: 1, createdAt: -1 }` | `server/src/models/Post.ts` |
| `POST /api/v2/media/sign`, Cloudinary signed params, TTL 3600 | `server/src/routes/media.ts`, `server/src/lib/cloudinaryStorage.ts` |
| Firebase v10+ bearer guard, 401 on every unauthenticated mutation | `server/src/middleware/auth.ts`, `server/src/lib/firebaseVerifier.ts` |
| Multer ≥ 2.3.0, synchronous `fileFilter`, magic-byte check, size limit | `server/src/middleware/upload.ts`, `server/src/lib/magicBytes.ts` |
| No GridFS, no `*.herokuapp.com`, no `ReactDOM.render`, no `form-data`, no `firebase/compat` | ESLint `no-restricted-imports` in both packages |

## API

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| GET | `/healthz` | – | liveness |
| POST | `/api/v2/media/sign` | Bearer | body `{ mimeType: image/jpeg\|png\|webp, size ≤ 5 MB, purpose?: post\|story }` → signed params, `ttl: 3600` |
| POST | `/api/v2/media/upload` | Bearer | multipart `file` (Multer memory + magic bytes) → `{ mediaUrl }`; fallback when direct upload is blocked |
| GET | `/api/v2/posts?limit&before` | optional | newest first, cursor by `createdAt`; a token adds `verifiedByMe` |
| POST | `/api/v2/posts` | Bearer | `{ caption, mediaUrl }`; `mediaUrl` must be this user's signed upload |
| POST | `/api/v2/posts/:id/verify` | Bearer | `{ verified: boolean }` (desired state, idempotent); own post → 403 |
| GET | `/api/v2/stories` | – | active (not expired) stories |
| POST | `/api/v2/stories` | Bearer | `{ label, mediaUrl }` (purpose `story`), lives 24 h |

## Run it

Requirements: Node ≥ 22, a MongoDB Atlas cluster, a Firebase project (Email/Password sign-in, a service
account), a Pusher Channels app and a Cloudinary account (no payment card needed).

```bash
# API
cd server
cp .env.example .env            # fill in, put firebase-service-account.json next to it
npm ci
npm run dev                     # http://localhost:5001

# Client (second terminal)
cd client
cp .env.example .env.local      # Firebase web config + Pusher key
npm ci
npm run dev                     # http://localhost:5173 (proxies /api to :5001)
```

Without the `VITE_FIREBASE_*` values the client runs read-only (feed and stories, no sign-in).

## Quality gates

| Package | Command | What it covers |
| --- | --- | --- |
| server | `npm run typecheck` | TS strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`) |
| server | `npm run lint` | ESLint + forbidden imports |
| server | `npm test` | 46 Vitest + Supertest tests: 401 guard, sign/TTL/signature, Zod 400s, Multer fileFilter, magic bytes, 413, ownership of `mediaUrl`, verify 403/idempotency, CORS, schema indexes, env validation. In-memory repositories and a fake token verifier: no cloud secrets needed |
| client | `npm run typecheck` / `npm run lint` | TS strict + React hooks rules |
| client | `npm test` | 49 Vitest + Testing Library tests: feed reducer race/dedupe, Pusher cleanup under StrictMode, upload flow with progress and rollback, 5 MB guard, `response.ok`/401/500/abort/timeout handling, axe-core WCAG checks in jsdom |
| client | `npm run build` | `tsc -b` + Vite production build |
| client | `npm run e2e` | Playwright (desktop + mobile) + axe incl. colour contrast against the production build, API mocked |

Manual check with real services: sign in as user A in one window and user B in another; A posts a story
and a photo (progress bar runs, B sees it without reloading); A cannot verify own post; B verifies A's post
and the count updates in both windows.
