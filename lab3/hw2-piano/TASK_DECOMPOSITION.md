# HW2 — Implementation steps

## Step 1: Project shell and algorithmic keyboard
- [x] Set up an isolated React + Vite app under `lab3/hw2-piano`.
- [x] Generate MIDI 21–108 with the equal-tempered frequency formula.
- [x] Confirm the model yields 88 notes, 52 white keys, 36 black keys, A4 = 440 Hz.

## Step 2: Memoized key input
- [x] Render keys from generated data; no 88-button hardcoding.
- [x] Wrap `PianoKey` in `React.memo` and pass stable note callbacks.
- [x] Support pointer and keyboard press/release with accessible button labels.

## Step 3: Polyphonic audio engine
- [x] Lazily create and resume `AudioContext` after user interaction.
- [x] Track active MIDI voices in insertion-ordered `Map` with an eight-voice limit.
- [x] Release the oldest voice first and use a short exponential gain release.
- [x] Disconnect oscillator and gain nodes after each voice ends.

## Step 4: FIFO recorder and sequencer
- [x] Record `{ midi, freqHz, durationMs, deltaMs }` for each note.
- [x] Replay overlapping notes at 0.5×, 1×, and 2× speed.
- [x] Cancel pending start/release timers with `AbortController` on Stop and unmount.
- [x] Guard note releases with voice identity to protect repeated MIDI notes.

## Step 5: Studio interface and review
- [x] Add responsive piano, recording controls, status, voice count, and take display.
- [x] Build the production bundle.
- [ ] Manually listen to audio behavior and inspect key renders with React DevTools Profiler.
