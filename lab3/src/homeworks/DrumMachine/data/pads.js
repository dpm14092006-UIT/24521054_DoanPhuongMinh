export const PADS = [
  { id: 'tom1', key: 'W', code: 'KeyW', name: 'Tom 1', file: '/sounds/tom-1.mp3', playbackRate: 1 },
  { id: 'tom2', key: 'A', code: 'KeyA', name: 'Tom 2', file: '/sounds/tom-2.mp3', playbackRate: 1 },
  { id: 'tom3', key: 'S', code: 'KeyS', name: 'Tom 3', file: '/sounds/tom-3.mp3', playbackRate: 1 },
  { id: 'tom4', key: 'D', code: 'KeyD', name: 'Tom 4', file: '/sounds/tom-4.mp3', playbackRate: 0.76 },
  { id: 'snare', key: 'J', code: 'KeyJ', name: 'Snare', file: '/sounds/snare.mp3', playbackRate: 1 },
  { id: 'crash', key: 'K', code: 'KeyK', name: 'Crash', file: '/sounds/crash.mp3', playbackRate: 1 },
  { id: 'kick', key: 'L', code: 'KeyL', name: 'Kick', file: '/sounds/kick.mp3', playbackRate: 1 },
];

export const PAD_MAP = new Map(PADS.map((pad) => [pad.code, pad]));
