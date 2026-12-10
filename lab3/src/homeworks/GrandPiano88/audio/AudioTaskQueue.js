function abortableSleep(milliseconds, signal) {
  if (signal.aborted) return Promise.resolve(false);

  return new Promise((resolve) => {
    let timerId;

    const finish = (completed) => {
      clearTimeout(timerId);
      signal.removeEventListener('abort', handleAbort);
      resolve(completed);
    };

    const handleAbort = () => finish(false);
    signal.addEventListener('abort', handleAbort, { once: true });
    timerId = setTimeout(() => finish(true), Math.max(0, milliseconds));
  });
}

export class AudioTaskQueue {
  constructor() {
    this.tasks = [];
    this.openNotes = new Map();
    this.recording = false;
    this.lastStartedAt = null;
    this.nextOrder = 0;
    this.controller = null;
  }

  beginRecording() {
    this.tasks = [];
    this.openNotes.clear();
    this.lastStartedAt = null;
    this.nextOrder = 0;
    this.recording = true;
  }

  recordOn(midi, freqHz) {
    if (!this.recording || this.openNotes.has(midi)) return;

    const startedAt = performance.now();
    this.openNotes.set(midi, {
      midi,
      freqHz,
      startedAt,
      deltaMs: this.lastStartedAt === null ? 0 : startedAt - this.lastStartedAt,
      order: this.nextOrder,
    });
    this.lastStartedAt = startedAt;
    this.nextOrder += 1;
  }

  recordOff(midi, endedAt = performance.now()) {
    if (!this.recording) return false;
    const openNote = this.openNotes.get(midi);
    if (!openNote) return false;

    this.openNotes.delete(midi);
    this.tasks.push({
      midi: openNote.midi,
      freqHz: openNote.freqHz,
      durationMs: Math.max(45, endedAt - openNote.startedAt),
      deltaMs: openNote.deltaMs,
      order: openNote.order,
    });
    return true;
  }

  endRecording() {
    const endedAt = performance.now();
    for (const midi of [...this.openNotes.keys()]) this.recordOff(midi, endedAt);
    this.recording = false;
    this.tasks.sort((first, second) => first.order - second.order);
    this.tasks = this.tasks.map(({ order, ...task }) => task);
    return [...this.tasks];
  }

  async play({ synth, speed = 1, onNoteOn = () => {}, onNoteOff = () => {} }) {
    if (![0.5, 1, 2].includes(speed)) throw new RangeError('Tốc độ phát phải là 0.5x, 1x hoặc 2x.');
    if (this.tasks.length === 0) return;

    this.stopPlayback(synth);
    const controller = new AbortController();
    this.controller = controller;
    const { signal } = controller;
    const pendingReleases = new Set();

    try {
      for (const task of this.tasks) {
        const shouldContinue = await abortableSleep(task.deltaMs / speed, signal);
        if (!shouldContinue || signal.aborted) break;

        const voice = synth.noteOn(task.midi, task.freqHz, { retrigger: true });
        if (!voice) continue;
        onNoteOn(task.midi);

        const release = (async () => {
          const durationCompleted = await abortableSleep(task.durationMs / speed, signal);
          if (durationCompleted && !signal.aborted && synth.noteOff(task.midi, voice)) {
            onNoteOff(task.midi);
          }
        })();

        pendingReleases.add(release);
        release.then(
          () => pendingReleases.delete(release),
          () => pendingReleases.delete(release),
        );
      }

      await Promise.allSettled([...pendingReleases]);
    } finally {
      if (this.controller === controller) this.controller = null;
    }
  }

  stopPlayback(synth) {
    this.controller?.abort();
    this.controller = null;
    synth.stopAll(0.008);
  }
}
