# AI failure audit

This audit records the concrete event bugs and race conditions found while implementing the Week 3 work, the fixes, and the repeatable evidence captured from Vitest and Chrome DevTools Protocol.

## Findings

### 1. A keydown-only draft can leave a drum pad stuck

**Failure pattern:** the supplied starter hook listens for `keydown` but does not track and release the pressed physical key on `keyup`, window blur, or tab visibility change. The React pad can remain visually active after the user releases the key or changes tabs.

**Fix:** `useDrumKeyboard` tracks held `e.code` values in a `Set`, handles `keyup`, and releases all held pads on blur, hidden-document changes, and effect cleanup.

**Evidence:** `useDrumKeyboard > releases a held pad after keyup even if focus moved into an input` and `useDrumKeyboard > releases all held pads when the window loses focus` pass. DevTools reports the W pad as `aria-pressed="true"` after keydown and `"false"` after keyup.

### 2. A tag-name-only typing guard misses rich-text editors

**Failure pattern:** checking only whether `event.target.tagName` equals `INPUT`, `TEXTAREA`, or `SELECT` misses `contenteditable`, `role="textbox"`, and a child element inside an editable region. A physical W could both type and trigger a drum.

**Fix:** the keyboard hook uses `closest()` against text input, editable, and textbox selectors. `isComposing` events are skipped before resolving a pad.

**Evidence:** the hook test sends `KeyW` to an input, a child of a contenteditable region, and a composing keyboard event; hit count stays unchanged. The DevTools run measured the visible hit log at 2 before and after all three cases.

### 3. A momentary pointer timeout can release a still-held keyboard pad

**AI implementation bug:** the first UI pass stored one active boolean per pad. If a user held W, clicked the W pad, and the click timeout fired before keyup, the pointer release cleared the keyboard's active state even though W remained held.

**Fix:** each pad tracks its active input owners independently. The pointer timeout releases only the pointer owner; keyboard keyup releases the keyboard owner. Timers are cleared on unmount.

**Evidence:** `DrumMachine > keeps a pad active until both keyboard and pointer activation end` passes. The DevTools run held W, clicked the same pad, waited beyond the pointer timeout, and read `aria-pressed="true"`; keyup then changed it to `"false"`.

### 4. `e.repeat` alone does not cover composition or duplicate first events

**Failure pattern:** an OS repeat guard prevents the usual held-key flood, but it does not ignore IME composition and does not defend against two duplicate `keydown` events both marked `repeat: false`.

**Fix:** check `event.isComposing` and use the held-code `Set` as an additional duplicate guard until keyup.

**Evidence:** the DevTools event sequence and the Vitest cases verify one hit for the first physical keydown, no extra hit for repeat or duplicate events, and no hit during composition.

## DevTools verification record

`npm run test:devtools` launches the installed Chrome binary headlessly, connects through the Chrome DevTools Protocol, and exercises the built production preview. The captured result was:

```json
{
  "pageTitle": "Week 3 · Interaction Engineering",
  "audioStatus": "Samples loaded. Pads are ready.",
  "keyboardDown": { "pressed": "true", "prevented": true, "hits": 1, "liveText": "Hit 1: Tom 1" },
  "overlapAfterPointerRelease": { "pressed": "true", "hits": 2 },
  "keyboardRelease": "false",
  "focusAndImeIsolation": { "before": 2, "after": 2 },
  "pvsArena": { "loaded": { "cards": 2, "stock": "12 phần thưởng", "buttonDisabled": false, "virtualRows": 13 }, "claimAfter": { "stock": "11 phần thưởng", "button": "Đã nhận" } },
  "grandPiano": { "keys": 88, "whiteKeys": 52, "blackKeys": 36 }
}
```

Automated results from the same workspace: **7 test files, 16 tests passed**; `npm run build` succeeded; `npm audit` reported **0 vulnerabilities**.

## Lighthouse evidence

The production preview was measured with Lighthouse CLI using headless Chrome in mobile mode. The archived HTML and JSON reports record **100 Performance, 100 Accessibility, 100 Best Practices, and 100 SEO** for that run. The report does not establish manual WCAG certification, and Lighthouse scores can vary by browser version and runtime conditions.

See the HW3-specific failure audit in `src/homeworks/KraftonPubgVnArena/AI_FAILURE_AUDIT.md` for countdown drift, duplicate claim, and server-authoritative inventory cases.
