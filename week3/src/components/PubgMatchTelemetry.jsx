import { useEffect, useState } from 'react';
import { PUBG_VN_SQUADS } from '../data/pubgSquads.js';
import { fetchKraftonPubgTelemetry } from '../services/pubgTelemetry.js';
import './PubgMatchTelemetry.css';

export function PubgMatchTelemetry({ initialSquadId = 'te' }) {
  const [squadId, setSquadId] = useState(initialSquadId);
  const [view, setView] = useState({ status: 'LOADING', data: null, error: null });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!squadId) {
      setView({ status: 'IDLE', data: null, error: null });
      return undefined;
    }

    const controller = new AbortController();
    let active = true;
    setView({ status: 'LOADING', data: null, error: null });

    fetchKraftonPubgTelemetry(squadId, { signal: controller.signal })
      .then((payload) => {
        if (!active || controller.signal.aborted) return;
        setView({ status: 'SUCCESS', data: payload, error: null });
      })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return;
        setView({ status: 'ERROR', data: null, error: error.message });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [squadId, retryTick]);

  return (
    <section className="pubg-monitor" aria-labelledby="pubg-monitor-title">
      <header className="pubg-monitor__heading">
        <p className="pubg-monitor__eyebrow">KRAFTON · PUBG VIETNAM SERIES</p>
        <h2 id="pubg-monitor-title">Match telemetry</h2>
        <p className="pubg-monitor__notice">
          Demonstration feed. Connect a verified endpoint with VITE_PUBG_TELEMETRY_ENDPOINT for live data.
        </p>
      </header>

      <nav className="squad-selector" aria-label="Choose squad">
        {PUBG_VN_SQUADS.map((squad) => (
          <button
            key={squad.id}
            type="button"
            aria-pressed={squadId === squad.id}
            onClick={() => setSquadId(squad.id)}
          >
            {squad.code}
          </button>
        ))}
      </nav>

      {view.status === 'LOADING' ? (
        <section className="telemetry-card" aria-busy="true" aria-label="Loading telemetry">
          <p>Syncing match signal…</p>
        </section>
      ) : null}

      {view.status === 'ERROR' ? (
        <section className="telemetry-card telemetry-card--error" role="alert">
          <h3>Signal unavailable</h3>
          <p>{view.error}</p>
          <button type="button" onClick={() => setRetryTick((tick) => tick + 1)}>
            Retry connection
          </button>
        </section>
      ) : null}

      {view.status === 'SUCCESS' ? (
        <article className="telemetry-card" aria-live="polite" aria-atomic="true">
          <header className="telemetry-card__heading">
            <h3>{view.data.name}</h3>
            <p>{view.data.map} · {view.data.phase}</p>
          </header>
          <dl className="telemetry-stats">
            <dt>Alive</dt><dd>{view.data.alive}</dd>
            <dt>Kills</dt><dd>{view.data.kills}</dd>
            <dt>WWCD chance</dt><dd>{view.data.wwcdProb}</dd>
          </dl>
          <p className="telemetry-card__status">{view.data.status}</p>
          <p className="telemetry-card__timestamp">
            Updated <time dateTime={view.data.receivedAt}>{new Date(view.data.receivedAt).toLocaleTimeString()}</time>
          </p>
        </article>
      ) : null}
    </section>
  );
}
