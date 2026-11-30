# HW2 — Keyspace 88

React + Vite piano implementing algorithmic A0–C8 key generation, an eight-voice Web Audio synth, memoized keys, and a cancellable FIFO recorder/sequencer.

## Run locally

```bash
npm install
npm run dev
```

The browser may require a user gesture before it starts Web Audio. Click or press a piano key to initialize the audio context. The keyboard scrolls horizontally; focus a key with Tab, then hold Enter or Space to play it.

## Implementation steps

See [`TASK_DECOMPOSITION.md`](./TASK_DECOMPOSITION.md) for the step-by-step build and acceptance checklist.

## Structure

- `src/data/pianoNotes.js`: MIDI 21–108 generation and equal-tempered frequency formula.
- `src/components/PianoKey.jsx`: `React.memo` key with stable props and pointer/keyboard input.
- `src/audio/PolyphonicSynth.js`: Web Audio voices, release envelope, and FIFO stealing.
- `src/audio/AudioTaskQueue.js`: recording, concurrent replay, speed scaling, and AbortController cleanup.
- `src/App.jsx`: studio UI and state integration.
