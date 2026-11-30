import { memo } from 'react';

export const PianoKey = memo(function PianoKey({
  midi,
  noteName,
  isBlack,
  isPressed,
  leftPx,
  onNoteOn,
  onNoteOff,
}) {
  const handlePointerDown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    onNoteOn(midi);
  };

  const handleKeyDown = (event) => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) onNoteOn(midi);
  };

  const handleKeyUp = (event) => {
    if (event.code !== 'Space' && event.code !== 'Enter') return;
    event.preventDefault();
    onNoteOff(midi);
  };

  return (
    <button
      type="button"
      className={`piano-key ${isBlack ? 'piano-key--black' : 'piano-key--white'}${isPressed ? ' is-pressed' : ''}`}
      style={isBlack ? { left: `${leftPx}px` } : undefined}
      aria-label={`${noteName}, ${midi} MIDI`}
      aria-pressed={isPressed}
      onPointerDown={handlePointerDown}
      onPointerUp={() => onNoteOff(midi)}
      onPointerCancel={() => onNoteOff(midi)}
      onLostPointerCapture={() => onNoteOff(midi)}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={() => onNoteOff(midi)}
      onContextMenu={(event) => event.preventDefault()}
    >
      {!isBlack && noteName.startsWith('C') && (
        <span className="piano-key__label" aria-hidden="true">{noteName}</span>
      )}
    </button>
  );
});
