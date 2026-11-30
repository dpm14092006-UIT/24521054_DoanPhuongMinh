const MIN_GAIN = 0.0001;

export class PolyphonicSynth {
  constructor(maxVoices = 8) {
    this.maxVoices = maxVoices;
    this.context = null;
    this.masterGain = null;
    // Map insertion order gives us an O(1) FIFO voice pool.
    this.voices = new Map();
    this.onVoiceStolen = null;
  }

  ensureContext() {
    if (!this.context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('Trình duyệt này không hỗ trợ Web Audio API.');

      this.context = new AudioContextClass();
      this.masterGain = this.context.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.context.destination);
    }

    if (this.context.state === 'suspended') {
      this.context.resume().catch(() => {});
    }

    return this.context;
  }

  noteOn(midi, freqHz, { retrigger = false } = {}) {
    if (this.voices.has(midi)) {
      if (!retrigger) return null;
      this.noteOff(midi, null, 0.015);
    }

    const context = this.ensureContext();

    if (this.voices.size >= this.maxVoices) {
      const oldestMidi = this.voices.keys().next().value;
      this.noteOff(oldestMidi, null, 0.02);
      this.onVoiceStolen?.(oldestMidi);
    }

    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const now = context.currentTime;

    oscillator.type = 'triangle';
    oscillator.frequency.setValueAtTime(freqHz, now);
    gain.gain.setValueAtTime(MIN_GAIN, now);
    gain.gain.exponentialRampToValueAtTime(0.14, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.085, now + 0.11);

    oscillator.connect(gain);
    gain.connect(this.masterGain);

    const voice = { oscillator, gain };
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
    oscillator.start(now);
    this.voices.set(midi, voice);
    return voice;
  }

  noteOff(midi, expectedVoice = null, releaseSeconds = 0.04) {
    const voice = this.voices.get(midi);
    if (!voice || (expectedVoice && voice !== expectedVoice)) return false;

    this.voices.delete(midi);
    const now = this.context.currentTime;
    const amplitude = voice.gain.gain;

    if (typeof amplitude.cancelAndHoldAtTime === 'function') {
      amplitude.cancelAndHoldAtTime(now);
    } else {
      amplitude.cancelScheduledValues(now);
      amplitude.setValueAtTime(Math.max(amplitude.value, MIN_GAIN), now);
    }

    amplitude.exponentialRampToValueAtTime(MIN_GAIN, now + releaseSeconds);
    voice.oscillator.stop(now + releaseSeconds + 0.005);
    return true;
  }

  stopAll(releaseSeconds = 0.015) {
    for (const midi of [...this.voices.keys()]) {
      this.noteOff(midi, null, releaseSeconds);
    }
  }

  async close() {
    this.stopAll(0.005);
    const oldContext = this.context;
    this.context = null;
    this.masterGain = null;

    if (oldContext && oldContext.state !== 'closed') {
      try {
        await oldContext.close();
      } catch {
        // Closing during browser teardown is best effort.
      }
    }
  }
}
