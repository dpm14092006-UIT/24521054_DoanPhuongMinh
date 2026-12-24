# Exercise 3.2 · Consent, Agent Discovery & React Modernization

## Steps completed

1. Added a state-changing `sendSupportMessage` WebMCP tool that validates room/message inputs and waits for the app's explicit approval dialog before requesting an ID token or making the POST request.
2. Added a native `<dialog>` confirmation surface with the target room and full message, plus explicit Approve and Reject controls. Rejecting or dismissing the dialog sends no request.
3. Added `/llms.txt` with actual endpoint schemas, the enforced rate limit, and security rules; added a restrictive `robots.txt` for the API and media paths.
4. Used CSS Modules and `lucide-react`; no styled-components or Phosphor dependency is used.
5. The project uses React 19. The slide title's “React 9” appears to be a version typo, not a separate React release target.

## WebMCP consent version note

`requestUserInteraction()` appears in the draft material, but current Chrome WebMCP exposes an execution signal and consequential annotations rather than a native user-interaction method. The tool therefore awaits the app-owned `client.requestUserInteraction()` wrapper, which opens the accessible approval dialog. The server still verifies Firebase authentication and validates every message. A browser's confirmation hint is not treated as a security boundary.

The tool is registered only for a signed-in user and feature-detects WebMCP through the React hook. Browser discovery, rejection-without-POST, and approval-with-POST still need manual verification in a supported Chromium runtime with configured services.

Ảnh (chỉ lưu trên máy): `exercise-3.2.jpg`
