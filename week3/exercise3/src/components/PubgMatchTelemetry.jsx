import { useEffect, useState } from 'react';
import { fetchKraftonPubgTelemetry } from '../services/pubgTelemetry.js';
import './PubgMatchTelemetry.css';

export function PubgMatchTelemetry({ squadId = 'te' }) {
  const [view, setView] = useState({
    status: squadId ? 'LOADING' : 'IDLE',
    data: null,
    error: null,
    squadId,
    retryTick: 0,
  });
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    if (!squadId) return undefined;

    const controller = new AbortController();
    let active = true;

    fetchKraftonPubgTelemetry(squadId, { signal: controller.signal })
      .then((payload) => {
        if (!active || controller.signal.aborted) return;
        setView({
          status: 'SUCCESS',
          data: payload,
          error: null,
          squadId,
          retryTick,
        });
      })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return;
        setView({
          status: 'ERROR',
          data: null,
          error: error.message,
          squadId,
          retryTick,
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [squadId, retryTick]);

  const isCurrentRequest = view.squadId === squadId && view.retryTick === retryTick;
  const status = !squadId ? 'IDLE' : isCurrentRequest ? view.status : 'LOADING';

  if (status === 'IDLE') {
    return (
      <section className="telemetry-card idle-card" aria-label="Telemetry status">
        <span className="card-kicker">System state · Idle</span>
        <h2>Radar standby</h2>
        <p>Chọn một đội để bắt đầu nhận telemetry.</p>
      </section>
    );
  }

  if (status === 'LOADING') {
    return (
      <section
        className="telemetry-card skeleton-card"
        aria-busy="true"
        aria-label={`Đang tải telemetry cho ${squadId.toUpperCase()}`}
      >
        <span className="visually-hidden">Đang đồng bộ radar KRAFTON…</span>
        <div className="skeleton-heading" aria-hidden="true">
          <span className="skeleton-line skeleton-title" />
          <span className="skeleton-line skeleton-subtitle" />
        </div>
        <div className="skeleton-stats" aria-hidden="true">
          <span className="skeleton-stat" />
          <span className="skeleton-stat" />
          <span className="skeleton-stat" />
        </div>
        <span className="skeleton-line skeleton-status" aria-hidden="true" />
      </section>
    );
  }

  if (status === 'ERROR') {
    return (
      <section className="telemetry-card error-card" role="alert">
        <div>
          <span className="card-kicker">Connection interrupted</span>
          <h2>Blue-Zone Link Lost</h2>
          <p>{view.error}</p>
        </div>
        <button
          className="retry-button"
          type="button"
          onClick={() => setRetryTick((tick) => tick + 1)}
        >
          Reconnect Satellite <span aria-hidden="true">↗</span>
        </button>
      </section>
    );
  }

  const squad = view.data;

  return (
    <article className="telemetry-card success-card" aria-live="polite" aria-atomic="true">
      <header className="match-card-heading">
        <div>
          <span className="card-kicker">{squad.code} · {squad.status}</span>
          <h2>{squad.name}</h2>
          <p>{squad.map} <span aria-hidden="true">·</span> {squad.phase}</p>
        </div>
        <span className="live-pill"><span aria-hidden="true" /> Live simulation</span>
      </header>

      <dl className="telemetry-stats">
        <div>
          <dt>Alive</dt>
          <dd>{squad.alive}</dd>
        </div>
        <div>
          <dt>Kills</dt>
          <dd>{squad.kills}</dd>
        </div>
        <div>
          <dt>WWCD</dt>
          <dd>{squad.wwcdProb}</dd>
        </div>
      </dl>

      <p className="squad-status">Match telemetry received</p>
    </article>
  );
}
