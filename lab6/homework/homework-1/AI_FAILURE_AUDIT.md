# AI_FAILURE_AUDIT.md — Homework 1

Each entry: date, context (what the AI/spec produced), the broken excerpt, why it is wrong, and the verified
fix with the test that proves it. "Spec drift" entries are places where copying the slide code verbatim
would have shipped a bug; they are logged the same way because the slide code was AI-generated.

The commit is the one that brought the fixed code into the repository. These mistakes were fixed before the first commit, so the broken code itself is only in the excerpt, not in git history.

| ID | Date | Area | Summary | Commit |
| --- | --- | --- | --- | --- |
| HW1-01 | 2026-12-19 | Upload security | Fixed shared folder signature lets any user overwrite or claim any asset | e71b54d, 165611e |
| HW1-02 | 2026-12-19 | React state | Verify button state lived only in local `useState` and `key` sat on the wrong element | 165611e, d5180c1 |
| HW1-03 | 2026-12-19 | Upload UX | `fetch` PUT cannot report upload progress | df7b212 |
| HW1-04 | 2026-12-19 | HTTP client | `res.json()` called without checking `res.ok` | df7b212 |
| HW1-05 | 2026-12-19 | Zod 4 | Deprecated `z.string().url()` / `.datetime()` | e71b54d, df7b212 |
| HW1-06 | 2026-12-19 | Tests | Abort and timeout tests were wrong (fake fetch + cross-realm `instanceof`) | df7b212, 7f0650a |
| HW1-07 | 2026-12-19 | React purity | `Date.now()` called during render | d5180c1 |
| HW1-08 | 2026-12-19 | Dependencies | Firebase 12 pulls a vulnerable `@grpc/grpc-js` | df7b212 |
| HW1-09 | 2026-12-19 | Dependencies | Mongoose 8's MongoDB driver has a critical advisory: moved to Mongoose 9 | 665c536 |
| HW1-10 | 2026-12-19 | Spec drift | Two different TTLs in the slides (120 s vs 3600 s) | e71b54d |
| HW1-11 | 2026-12-24 | Zod boundary | Sign-in form was checked with a regex instead of Zod | df7b212, d5180c1 |

## HW1-01 — Fixed folder signature (slide 30)
- **Context:** contract `cloudinarySign.ts` signs `{ timestamp, folder: 'evidence-feed' }`.
- **Broken excerpt:** `const folder = 'evidence-feed'; api_sign_request({ timestamp, folder }, secret)`
- **Why wrong:** every signed user uploads into one folder with a name they choose, so one signature can
  overwrite another user's asset name for an hour, and the API cannot tell whose image a `mediaUrl` is.
  `POST /posts` would accept any URL (hot-linking, someone else's evidence).
- **Fix:** sign `{ timestamp, public_id: lab6-hw1/<uid>/<posts|stories>/<uuid>, allowed_formats }`
  (`server/src/lib/cloudinaryStorage.ts`) and accept a `mediaUrl` only if `isOwnedUrl()` matches the user,
  purpose and UUID name (`routes/posts.ts`, `routes/stories.ts`).
- **Proof:** `media.test.ts` (signature equals Cloudinary's own `api_sign_request`, new `public_id` each time),
  `posts.test.ts` "refuses a mediaUrl that is not this user's signed upload", `units.test.ts` ownership cases.

## HW1-02 — Verify state not persisted (slide 30)
- **Broken excerpt:** `const [verified, setVerified] = useState(false)` … `<article key={post._id}>`
- **Why wrong:** the toggle resets on reload and is never shared with other users; `key` inside the
  component does nothing (keys belong on the list item). Authors could also "verify" their own evidence.
- **Fix:** `POST /api/v2/posts/:id/verify { verified }` (desired state, `$addToSet`/`$pull`, 403 for the
  author), `aria-pressed` driven by the server's `verifiedByMe`, count pushed as a Pusher delta, `key` on `<li>`.
- **Proof:** `posts.test.ts` (403, idempotent, undo, broadcast), `EvidencePostCard.test.tsx`, `useSocialFeed.test.tsx`.

## HW1-03 — No upload progress with fetch (slide 24)
- **Broken excerpt:** `await fetch(uploadUrl, { method: 'PUT', body: file })` while the spec asks for a real-time progress bar.
- **Why wrong:** `fetch` exposes no upload progress events, so the progress bar could only jump 0 → 100.
- **Fix:** `XMLHttpRequest` + native `FormData` with `xhr.upload.onprogress` (`client/src/lib/directUpload.ts`).
- **Proof:** `directUpload.test.ts` (progress 25 → 100, exact form fields, no secret), `EvidenceUploadForm.test.tsx` ("Uploading 30%").

## HW1-04 — Missing `response.ok` check (slide 24, live-defense challenge D)
- **Broken excerpt:** `const { uploadUrl, publicUrl } = await res.json();`
- **Why wrong:** a 401/500 body is parsed as if it were a signature; the upload then fails with a confusing error.
- **Fix:** `createApi()` checks `res.ok`, turns failures into `ApiError(status, message)`, parses success bodies with Zod, supports `AbortSignal` and a timeout.
- **Proof:** `api.test.ts` (401, 500 HTML body, schema mismatch, abort, timeout, no request when signed out).

## HW1-05 — Zod 4 deprecations (slide 23)
- **Broken excerpt:** `mediaUrl: z.string().url(), createdAt: z.string().datetime()`
- **Fix:** `z.url()`, `z.iso.datetime()` (`client/src/types/*.ts`, `server/src/schemas/*.ts`).

## HW1-06 — Wrong abort/timeout tests (AI-written tests)
- **Context:** the first version of `api.test.ts` failed: the fake `fetch` ignored a signal that was already
  aborted (real `fetch` rejects immediately), and the timeout branch used `err instanceof DOMException`, which
  is false when the exception comes from another realm (Node vs jsdom).
- **Fix:** the fake now behaves like real `fetch`; the client checks `err.name === 'TimeoutError'`.
- **Proof:** both tests pass; the timeout path now shows "The server took too long to answer."

## HW1-07 — Impure render (React Compiler lint)
- **Broken excerpt:** `stories.filter((s) => Date.parse(s.expiresAt) > Date.now())` inside the hook body.
- **Fix:** a `now` state refreshed by a 60-second interval (`hooks/useStories.ts`); `eslint-plugin-react-hooks` passes.

## HW1-08 — Vulnerable transitive dependency in Firebase 12
- **Found by:** `npm audit --omit=dev` (4 high, `@grpc/grpc-js` via `@firebase/firestore`).
- **Fix:** `firebase@^13.5.1` (still the modular v10+ API); audit reports 0 vulnerabilities.

## HW1-09 — "Mongoose 8" ships a critical driver advisory
- **Context:** slides 19/25/33 ask for Mongoose 8; the first version used `mongoose@^8.24.15`.
- **Found by:** `npm audit --omit=dev`: 2 critical advisories in its pinned `mongodb@6.20` driver
  (GHSA-qmhq-mh7j-xr7c SRV redirect, GHSA-77w5-j825-v4qm reply leak, GHSA-c5cf-gf4q-92vj OIDC). Every
  Mongoose 8 release pins an affected 6.x driver, so no Mongoose 8 version is clean.
- **Fix:** `mongoose@^9.13.6`. The schema API is the same: `timestamps: true`, the `{ createdAt: -1 }` and
  `{ authorUid: 1, createdAt: -1 }` indexes, the TTL index and the promise-based `lean()` queries are unchanged.
  HW3 made the same choice, so the whole lab uses one driver line.
- **Proof:** typecheck, lint and all 46 server tests pass (including `models.test.ts`, which asserts the indexes);
  `npm audit --omit=dev` reports 0 vulnerabilities.

## HW1-10 — Conflicting TTLs in the slides
- **Spec:** slide 25 presigns S3/R2 PUT URLs for 120 s; slide 30 requires `ttl: 3600` for Cloudinary.
- **Decision:** Cloudinary is used (no payment card needed). Cloudinary accepts a signed timestamp for exactly
  one hour, so `ttl` is 3600 and `expiresAt = timestamp + 3600` (asserted in `media.test.ts`).

## HW1-11 — Sign-in form without Zod (slide 19)
- **Context:** slide 19 asks for Zod validation on all user inputs; the AI-written `AuthPanel` used its own check.
- **Broken excerpt:** `if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 6)`
- **Why wrong:** the regex accepts addresses such as `a@b.c`, and one message covers both fields.
- **Fix:** `SignInSchema` (`client/src/types/auth.ts`), used by `client/src/components/AuthPanel.tsx`.
- **Proof:** `AuthPanel.test.tsx` (3 of its 4 cases failed before the fix).
