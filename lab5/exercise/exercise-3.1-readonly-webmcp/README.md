# Exercise 3.1 · Read-Only Evidence WebMCP Tool

## Steps completed

1. Registered `searchEvidenceClips` with a player input schema and the read-only annotation.
2. Validated its arguments in the handler, queried the reel API, and returned only the matching clip fields.
3. Marked API results as untrusted external content and kept the operation read-only.
4. Used Chrome's React WebMCP hook, which feature-detects the browser API and manages registration cleanup with the component lifecycle.

## API compatibility

The original slide shows `navigator.modelContext` and `unregisterTool()`. Current Chrome documentation uses `document.modelContext`, `inputSchema`, `annotations`, and an `AbortSignal` for unregistering. The React hook wraps that current lifecycle. WebMCP remains experimental; enable it in a supported Chromium build and use a secure context (localhost is suitable for local development) to verify discovery.

Ảnh (chỉ lưu trên máy): `exercise-3.1.jpg`
