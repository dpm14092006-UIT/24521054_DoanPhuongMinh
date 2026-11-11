import { useCallback, useEffect, useRef, useState } from 'react';
import { PAD_MAP, PADS } from './data/pads.js';
import { useDrumAudio } from './hooks/useDrumAudio.js';
import { useDrumKeyboard } from './hooks/useDrumKeyboard.js';
import './DrumMachine.css';

const MAX_HITS = 12;

export function DrumMachine() {
  const audio = useDrumAudio();
  const [activePads, setActivePads] = useState(() => new Set());
  const [hits, setHits] = useState([]);
  const [keyboardEnabled, setKeyboardEnabled] = useState(true);
  const hitCounter = useRef(0);
  const releaseTimers = useRef(new Map());
  const activationOwners = useRef(new Map());

  const pressPad = useCallback((id, source) => {
    const owners = activationOwners.current.get(id) ?? new Set();
    owners.add(source);
    activationOwners.current.set(id, owners);
    setActivePads((current) => current.has(id) ? current : new Set(current).add(id));
  }, []);

  const releasePad = useCallback((id, source = 'keyboard') => {
    const owners = activationOwners.current.get(id);
    if (!owners) return;
    owners.delete(source);
    if (owners.size > 0) return;
    activationOwners.current.delete(id);

    setActivePads((current) => {
      if (!current.has(id)) return current;
      const next = new Set(current);
      next.delete(id);
      return next;
    });
  }, []);

  const triggerPad = useCallback((id, source = 'keyboard') => {
    const pad = PADS.find((item) => item.id === id);
    if (!pad) return;

    pressPad(id, source);
    audio.playPad(id);

    hitCounter.current += 1;
    const hit = {
      id: hitCounter.current,
      padId: id,
      name: pad.name,
      key: pad.key,
      timestamp: new Date(),
    };
    setHits((current) => [hit, ...current].slice(0, MAX_HITS));
  }, [audio.playPad, pressPad]);

  const triggerFromButton = useCallback((id) => {
    triggerPad(id, 'pointer');
    const existingTimer = releaseTimers.current.get(id);
    if (existingTimer) window.clearTimeout(existingTimer);

    const timer = window.setTimeout(() => {
      releasePad(id, 'pointer');
      releaseTimers.current.delete(id);
    }, 150);
    releaseTimers.current.set(id, timer);
  }, [releasePad, triggerPad]);

  useEffect(() => () => {
    for (const timer of releaseTimers.current.values()) window.clearTimeout(timer);
    releaseTimers.current.clear();
  }, []);

  useDrumKeyboard(PAD_MAP, triggerPad, releasePad, keyboardEnabled && audio.status === 'ready');

  function handleShortcutToggle(event) {
    setKeyboardEnabled(event.currentTarget.checked);
  }

  function handleClearHits() {
    setHits([]);
  }

  return (
    <section className="drum-studio" aria-labelledby="drum-studio-title">
      <header className="studio-heading">
        <section>
          <p className="studio-eyebrow">PRODUCTION STUDIO · HW 01</p>
          <h2 id="drum-studio-title">Drum machine</h2>
          <p className="studio-description">
            Seven responsive pads, a live signal meter, and a readable record of every hit.
          </p>
        </section>
        <button
          className="audio-start-button"
          type="button"
          onClick={audio.startAudio}
          disabled={audio.status === 'loading' || audio.status === 'ready'}
        >
          {audio.status === 'ready'
            ? 'Audio ready'
            : audio.status === 'loading'
              ? 'Loading sounds…'
              : 'Start audio'}
        </button>
      </header>

      <section className="studio-controls" aria-label="Drum controls">
        <label className="shortcut-toggle">
          <input type="checkbox" checked={keyboardEnabled} onChange={handleShortcutToggle} />
          <span>Keyboard shortcuts</span>
        </label>
        <p className="audio-state" role="status" aria-live="polite">
          {audio.status === 'ready'
            ? 'Samples loaded. Pads are ready.'
            : audio.status === 'loading'
              ? 'Loading seven drum samples.'
              : 'Start audio to load the drum samples.'}
        </p>
      </section>

      {audio.error ? <p className="studio-error" role="alert">{audio.error}</p> : null}

      <section className="pad-grid" aria-label="Drum pads">
        {PADS.map((pad) => (
          <button
            key={pad.id}
            className="drum-pad"
            type="button"
            aria-label={`${pad.name} pad, ${pad.key} key`}
            aria-pressed={activePads.has(pad.id)}
            disabled={audio.status !== 'ready'}
            onClick={() => triggerFromButton(pad.id)}
          >
            <kbd aria-hidden="true">{pad.key}</kbd>
            <span>{pad.name}</span>
          </button>
        ))}
      </section>

      <section className="studio-feedback" aria-label="Performance feedback">
        <article className="feedback-card level-card">
          <header className="feedback-heading">
            <h3>Signal level</h3>
            <output className="level-value" aria-live="off">{audio.levelDb} dBFS</output>
          </header>
          <div
            className="meter-track"
            role="meter"
            aria-label="Output level in dBFS"
            aria-valuemin="-60"
            aria-valuemax="0"
            aria-valuenow={audio.levelDb}
          >
            <span className="meter-fill" style={{ width: `${((audio.levelDb + 60) / 60) * 100}%` }} />
          </div>
          <p className="meter-caption">Digital signal level · −60 to 0 dBFS</p>
        </article>

        <article className="feedback-card hit-card">
          <header className="feedback-heading">
            <h3>Recent hits</h3>
            <button className="clear-hits-button" type="button" onClick={handleClearHits} disabled={hits.length === 0}>
              Clear
            </button>
          </header>
          <output className="latest-hit" aria-live="polite" aria-atomic="true">
            {hits[0] ? `Hit ${hits[0].id}: ${hits[0].name}` : 'No hits yet.'}
          </output>
          {hits.length ? (
            <ol className="hit-list" aria-label="Hit history">
              {hits.map((hit) => (
                <li key={hit.id}>
                  <span>{hit.name} <kbd>{hit.key}</kbd></span>
                  <time dateTime={hit.timestamp.toISOString()}>
                    {hit.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </time>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty-hits">Play a pad to start the session log.</p>
          )}
        </article>
      </section>

      <p className="keyboard-hint">
        Keys: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> toms · <kbd>J</kbd> snare · <kbd>K</kbd> crash · <kbd>L</kbd> kick
      </p>
    </section>
  );
}
