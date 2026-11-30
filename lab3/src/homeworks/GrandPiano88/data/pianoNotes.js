export const FIRST_MIDI_NOTE = 21; // A0
export const LAST_MIDI_NOTE = 108; // C8
export const WHITE_KEY_WIDTH = 36;
export const BLACK_KEY_WIDTH = 22;

const NOTE_NAMES = [
  'C', 'C♯', 'D', 'D♯', 'E', 'F',
  'F♯', 'G', 'G♯', 'A', 'A♯', 'B',
];

const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export function midiToFrequency(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function generatePianoNotes() {
  let whiteKeysBefore = 0;
  const notes = [];

  for (let midi = FIRST_MIDI_NOTE; midi <= LAST_MIDI_NOTE; midi += 1) {
    const pitchClass = midi % 12;
    const isBlack = BLACK_PITCH_CLASSES.has(pitchClass);
    const note = {
      midi,
      noteName: `${NOTE_NAMES[pitchClass]}${Math.floor(midi / 12) - 1}`,
      freqHz: midiToFrequency(midi),
      isBlack,
      leftPx: isBlack
        ? whiteKeysBefore * WHITE_KEY_WIDTH - BLACK_KEY_WIDTH / 2
        : null,
    };

    notes.push(note);
    if (!isBlack) whiteKeysBefore += 1;
  }

  return notes;
}

export const PIANO_NOTES = generatePianoNotes();
export const WHITE_KEYS = PIANO_NOTES.filter((note) => !note.isBlack);
export const BLACK_KEYS = PIANO_NOTES.filter((note) => note.isBlack);
export const NOTES_BY_MIDI = new Map(PIANO_NOTES.map((note) => [note.midi, note]));
export const KEYBOARD_WIDTH = WHITE_KEYS.length * WHITE_KEY_WIDTH;
