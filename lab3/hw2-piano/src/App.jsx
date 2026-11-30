import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioTaskQueue } from './audio/AudioTaskQueue.js';
import { PolyphonicSynth } from './audio/PolyphonicSynth.js';
import { PianoKey } from './components/PianoKey.jsx';
import {
  BLACK_KEYS,
  KEYBOARD_WIDTH,
  NOTES_BY_MIDI,
  PIANO_NOTES,
  WHITE_KEYS,
  WHITE_KEY_WIDTH,
} from './data/pianoNotes.js';
import './App.css';

function App() {
  const synthRef = useRef(null);
  const queueRef = useRef(null);
  if (synthRef.current === null) synthRef.current = new PolyphonicSynth(8);
  if (queueRef.current === null) queueRef.current = new AudioTaskQueue();

  const [pressed, setPressed] = useState(() => new Set());
  const [isRecording, setIsRecording] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [recordedTasks, setRecordedTasks] = useState([]);
  const recordingRef = useRef(false);
  const playingRef = useRef(false);
  const playbackSessionRef = useRef(0);

  const updatePressed = useCallback((midi, isDown) => {
    setPressed((current) => {
      if (current.has(midi) === isDown) return current;
      const next = new Set(current);
      if (isDown) next.add(midi);
      else next.delete(midi);
      return next;
    });
  }, []);

  useEffect(() => {
    const synth = synthRef.current;
    const queue = queueRef.current;

    synth.onVoiceStolen = (midi) => {
      if (recordingRef.current) queue.recordOff(midi);
      updatePressed(midi, false);
    };

    return () => {
      playbackSessionRef.current += 1;
      recordingRef.current = false;
      playingRef.current = false;
      queue.stopPlayback(synth);
      synth.onVoiceStolen = null;
      void synth.close();
    };
  }, [updatePressed]);

  const handleNoteOn = useCallback((midi) => {
    if (playingRef.current) return;
    const note = NOTES_BY_MIDI.get(midi);
    if (!note) return;

    const voice = synthRef.current.noteOn(midi, note.freqHz);
    if (!voice) return;

    if (recordingRef.current) queueRef.current.recordOn(midi, note.freqHz);
    updatePressed(midi, true);
  }, [updatePressed]);

  const handleNoteOff = useCallback((midi) => {
    const released = synthRef.current.noteOff(midi);
    if (!released) return;

    if (recordingRef.current) queueRef.current.recordOff(midi);
    updatePressed(midi, false);
  }, [updatePressed]);

  const stopSequence = useCallback(() => {
    playbackSessionRef.current += 1;
    playingRef.current = false;
    queueRef.current.stopPlayback(synthRef.current);
    setIsPlaying(false);
    setPressed(new Set());
  }, []);

  const startRecording = useCallback(() => {
    stopSequence();
    synthRef.current.stopAll(0.008);
    queueRef.current.beginRecording();
    recordingRef.current = true;
    setPressed(new Set());
    setRecordedTasks([]);
    setIsRecording(true);
  }, [stopSequence]);

  const finishRecording = useCallback(() => {
    const tasks = queueRef.current.endRecording();
    recordingRef.current = false;
    synthRef.current.stopAll(0.008);
    setPressed(new Set());
    setRecordedTasks(tasks);
    setIsRecording(false);
  }, []);

  const playSequence = useCallback(async () => {
    if (recordingRef.current || playingRef.current || recordedTasks.length === 0) return;

    const session = playbackSessionRef.current + 1;
    playbackSessionRef.current = session;
    playingRef.current = true;
    setIsPlaying(true);
    setPressed(new Set());

    try {
      await queueRef.current.play({
        synth: synthRef.current,
        speed,
        onNoteOn: (midi) => updatePressed(midi, true),
        onNoteOff: (midi) => updatePressed(midi, false),
      });
    } catch (error) {
      console.error('Không thể phát lại chuỗi nốt:', error);
    } finally {
      if (playbackSessionRef.current === session) {
        playingRef.current = false;
        setIsPlaying(false);
        setPressed(new Set());
      }
    }
  }, [recordedTasks.length, speed, updatePressed]);

  const sequenceDurationMs = recordedTasks.reduce((timeline, task) => {
    const nextStart = timeline.start + task.deltaMs;
    return {
      start: nextStart,
      end: Math.max(timeline.end, nextStart + task.durationMs),
    };
  }, { start: 0, end: 0 }).end;
  const durationSeconds = (sequenceDurationMs / 1000).toFixed(1);

  return (
    <main className="studio-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Keyspace home">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span className="brand-name">KEYSPACE<span> / 88</span></span>
        </a>
        <span className="course-tag"><span className="course-tag__dot" /> WEB AUDIO LAB <span className="course-tag__divider">/</span> WEEK 03</span>
      </header>

      <section className="hero" id="top" aria-labelledby="page-title">
        <div>
          <p className="eyebrow">HW 02 <span>·</span> POLYPHONIC SYNTHESIZER</p>
          <h1 id="page-title">Play the <em>whole</em> spectrum.</h1>
          <p className="hero-copy">An 88-key instrument with an eight-voice engine and a sequencer that remembers every note.</p>
        </div>
        <div className="hero-stamp" aria-hidden="true">
          <span>21</span><i /><span>108</span>
          <small>MIDI RANGE</small>
        </div>
      </section>

      <section className="workbench" aria-label="Piano studio">
        <div className="workbench-top">
          <div className="instrument-heading">
            <span className="instrument-icon" aria-hidden="true">⌁</span>
            <div><p className="eyebrow">INSTRUMENT 01</p><h2>Grand piano</h2></div>
          </div>
          <div className="live-status" aria-live="polite">
            <span className={`live-status__light${isRecording ? ' is-recording' : isPlaying ? ' is-playing' : ''}`} />
            {isRecording ? 'RECORDING' : isPlaying ? 'PLAYING SEQUENCE' : 'READY TO PLAY'}
          </div>
        </div>

        <div className="control-row" aria-label="Recording and playback controls">
          <div className="transport-controls">
            {!isRecording ? (
              <button className="button button--record" type="button" onClick={startRecording} disabled={isPlaying}>
                <span className="record-symbol" aria-hidden="true" /> Record
              </button>
            ) : (
              <button className="button button--record is-active" type="button" onClick={finishRecording}>
                <span className="stop-symbol" aria-hidden="true" /> Finish take
              </button>
            )}
            <button className="button button--play" type="button" onClick={playSequence} disabled={isPlaying || isRecording || recordedTasks.length === 0}>
              <span className="play-symbol" aria-hidden="true" /> Play sequence
            </button>
            <button className="button button--stop" type="button" onClick={stopSequence} disabled={!isPlaying}>
              <span className="stop-symbol" aria-hidden="true" /> Stop
            </button>
          </div>

          <label className="speed-control" htmlFor="playback-speed">
            <span>SPEED</span>
            <select id="playback-speed" value={speed} disabled={isPlaying} onChange={(event) => setSpeed(Number(event.target.value))}>
              <option value={0.5}>0.5×</option>
              <option value={1}>1×</option>
              <option value={2}>2×</option>
            </select>
          </label>
        </div>

        <div className="metric-row" aria-live="polite">
          <div className="metric"><span className="metric__label">KEYS</span><strong>88</strong><small>52 white · 36 black</small></div>
          <div className="metric"><span className="metric__label">VOICE POOL</span><strong>{pressed.size}<i> / 8</i></strong><small>Oldest note released first</small></div>
          <div className="metric"><span className="metric__label">SEQUENCE</span><strong>{recordedTasks.length.toString().padStart(2, '0')}</strong><small>{recordedTasks.length ? `Notes · ${durationSeconds}s total` : 'No take recorded yet'}</small></div>
        </div>

        <div className="piano-frame">
          <div className="piano-frame__caption"><span>FULL RANGE</span><span>SCROLL TO EXPLORE <b aria-hidden="true">↔</b></span></div>
          <div className="piano-scroll" role="region" aria-label="Scrollable 88-key piano" tabIndex={0}>
            <div className="piano-keys" style={{ width: `${KEYBOARD_WIDTH}px`, '--white-key-width': `${WHITE_KEY_WIDTH}px` }}>
              {WHITE_KEYS.map((note) => (
                <PianoKey
                  key={note.midi}
                  midi={note.midi}
                  noteName={note.noteName}
                  isBlack={false}
                  isPressed={pressed.has(note.midi)}
                  leftPx={note.leftPx}
                  onNoteOn={handleNoteOn}
                  onNoteOff={handleNoteOff}
                />
              ))}
              {BLACK_KEYS.map((note) => (
                <PianoKey
                  key={note.midi}
                  midi={note.midi}
                  noteName={note.noteName}
                  isBlack
                  isPressed={pressed.has(note.midi)}
                  leftPx={note.leftPx}
                  onNoteOn={handleNoteOn}
                  onNoteOff={handleNoteOff}
                />
              ))}
            </div>
          </div>
          <div className="piano-frame__footer"><span>A0</span><span>{PIANO_NOTES.length} algorithmically generated keys</span><span>C8</span></div>
        </div>

        <div className="take-strip">
          <div className="take-strip__heading"><span className="take-strip__icon" aria-hidden="true">≋</span><div><h3>Last take</h3><p>{recordedTasks.length ? 'FIFO note queue · ready to replay' : 'Press Record, then play a melody or chord'}</p></div></div>
          <div className="take-notes" aria-label={`${recordedTasks.length} recorded notes`}>
            {recordedTasks.length ? recordedTasks.slice(0, 12).map((task, index) => (
              <span className="take-note" key={`${task.midi}-${index}`}>{NOTES_BY_MIDI.get(task.midi)?.noteName}</span>
            )) : <span className="take-empty">Your notes will appear here</span>}
            {recordedTasks.length > 12 && <span className="take-note take-note--more">+{recordedTasks.length - 12}</span>}
          </div>
        </div>
      </section>

      <footer className="page-footer">
        <p>Built for the study of sound, state &amp; time.</p>
        <div><span>REACT.MEMO</span><i>·</i><span>WEB AUDIO API</span><i>·</i><span>FIFO QUEUE</span></div>
      </footer>
    </main>
  );
}

export default App;
