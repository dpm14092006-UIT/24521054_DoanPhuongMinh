# Exercise 1.1 · 60fps Vertical Reels & IntersectionObserver

## Steps completed

1. Added a vertical, scroll-snapping feed whose cards use a 100dvh-based viewport.
2. Started muted inline playback only when a card is at least 75% visible; off-screen cards pause and the observer is disconnected on cleanup.
3. Replaced the retired ticker/MUI approach with CSS motion and semantic, labeled controls.
4. Kept the demo footage synthetic. A generated canvas stream lets the autoplay lifecycle run without shipping unlicensed gameplay footage. Database clips can use a licensed `videoUrl` instead.

## Media

Add licensed or user-owned files under `public/videos/` and set the matching `videoUrl` in a real reel record. Synthetic previews and the sample telemetry label are not evidence of an actual match.

Ảnh (chỉ lưu trên máy): `exercise-1.1.jpg`
