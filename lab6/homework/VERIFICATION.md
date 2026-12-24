# Lab 6 Homework Verification

Local verification on Windows, 2026-12-19 and rerun 2026-12-24, using Node.js 24.15.0 and npm 11.12.1.
All five packages were installed with `npm ci` from their lockfiles.

## Results

| Package | Typecheck | ESLint | Vitest | Build | npm audit |
| --- | --- | --- | --- | --- | --- |
| Homework 1 server | Pass | Pass | 46 passed | Typecheck covers the server; no build script | 0 vulnerabilities |
| Homework 1 client | Pass | Pass | 49 passed | Pass | 0 vulnerabilities |
| Homework 2 MCP agent | Pass | Pass | 82 passed | Pass | 0 vulnerabilities |
| Homework 3 server | Pass | Pass | 104 passed | Pass | 0 vulnerabilities |
| Homework 3 client | Pass | Pass | 52 passed | Pass | 0 vulnerabilities |

Playwright passed 10 tests for Homework 1, 2 for Homework 2, and 28 for Homework 3.
The browser suites include automated accessibility checks. Homework 1 uses mocked API responses.
Homework 3 runs against the local in-memory API. Homework 2 uses a local test page and Chromium.

## Review and fixes

- Updated Homework 2's default scan path, environment example, documentation and tests to match the imported folder layout.
- Updated the path-escape test to use a directory junction on Windows, where creating a file symlink required additional privileges. The test still checks that the link cannot escape the root.
- Added a regression test for a match change during an in-flight tracker read. The test exposed a stale-cache race in Homework 3. The tracker now retries the read when the match revision changes.
- Reviewed authentication, upload validation, MCP path restrictions and HTTP origin checks, tracker cache invalidation, and CI paths.
- Rechecked imported file names and text for the supplied identifiers. No matches remained.

The Homework 2 scan of Homework 1 source and environment examples reported 0 critical findings, 0 warnings and 5 informational findings for public Firebase configuration references and test fixtures. A scan including the generated client build also reported 18 warnings in the minified Firebase bundle. Those warnings matched bundled Firebase error constants. The separate client bundle check found no matches for the CI secret-name patterns.

The Homework 2 scan of its own source and scripts reported 0 critical findings, 0 warnings and 0 informational findings.

## Scope and limitations

The first Homework 3 browser run used two workers and produced two failures because tests reset the shared API state. The rerun used the configured single worker and all 28 tests passed.

Live MongoDB Atlas, Firebase, Pusher, Cloudinary, Gemini, Sentry and deployment accounts were unavailable. Their live integrations remain unverified. The CI YAML parsed successfully and its local paths were checked. The workflow is now in the repository root `.github/workflows/`.

## Known issue

`npm test` in `homework-1/server` intermittently ends with "Worker exited unexpectedly with exit code 3221226505" on Windows.
It still happens with `--pool=threads`, `--no-isolate` and `--no-file-parallelism`, so no config change was made.

## MongoDB check on a real server (2026-12-24)

A throwaway MongoDB 7.0.24 single-node replica set on `127.0.0.1` (not Atlas). All 8 checks passed:

- Homework 1: the `{ createdAt: -1 }` index and the story TTL index exist, `POST /posts` stores a document, a repeated
  verify adds the user once, and `GET /posts` reads the post back. Auth and Cloudinary were stand-ins.
- Homework 3: 40 seeded matches with no duplicate on a repeated key, streak 4 computed from the database, and a write
  made outside the API reached the change stream, triggered a republish and reset the streak to 0.
