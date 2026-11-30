# AI Failure Audit

One build failure from generated code was observed during this implementation. The external service integrations have not been configured or verified. Do not invent additional failures or mark unrun checks as verified.

The WebMCP API difference between the slide and current Chrome documentation was identified before implementation. It is documented in `exercise/exercise-3.1-readonly-webmcp/README.md` and `exercise/exercise-3.2-consent-agent-discovery/README.md`; it was not logged as a runtime AI failure.

Add an entry only after reproducing an actual AI-generated defect:

## Failure 01 — JSX in a `.js` module

### Original Prompt

Implement the Exercise 3.2 consent-aware WebMCP chat hook and include its status and consent dialog.

### Generated Code

`useWebMcpChatTools.js` returned a React fragment (`<>…</>`) even though the file used the `.js` extension.

### Root Cause

The Vite parser does not accept JSX syntax in a `.js` module.

### Manual Fix

Renamed the component module to `useWebMcpChatTools.jsx` and updated the import in `src/App.jsx`.

### Verification

`npm run build` completed successfully after the rename.

### Status

Verified

## Failure entry template

### Original Prompt

### Generated Code

### Root Cause

### Manual Fix

### Verification

### Status

Pending / Verified
