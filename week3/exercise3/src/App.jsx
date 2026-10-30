import { useState } from 'react';
import './App.css';
import { PubgMatchTelemetry } from './components/PubgMatchTelemetry.jsx';
import { PubgTacticalMap } from './components/PubgTacticalMap.jsx';
import { PUBG_VN_SQUADS } from './data/squads.js';

function App() {
  const [squadId, setSquadId] = useState('te');
  const activeSquad = PUBG_VN_SQUADS.find((squad) => squad.id === squadId);

  return (
    <main className="arena-shell">
      <header className="arena-topbar">
        <a className="arena-brand" href="#match-center" aria-label="KRAFTON PVS Match Center">
          <span className="brand-mark" aria-hidden="true">P</span>
          <span className="brand-wordmark">
            <strong>KRAFTON <i>/</i> PVS</strong>
            <small>PUBG BATTLEGROUNDS · VIETNAM SERIES</small>
          </span>
        </a>
        <div className="broadcast-state">
          <span className="broadcast-dot" aria-hidden="true" />
          <span>Simulation feed</span>
          <span className="broadcast-divider" aria-hidden="true" />
          <strong>MATCH 04</strong>
        </div>
      </header>

      <section className="match-banner" id="match-center" aria-labelledby="match-title">
        <div className="match-title-block">
          <p className="match-eyebrow"><span>VNL</span> · PVS MATCH CENTER · WEEK 03</p>
          <h1 id="match-title">BATTLEGROUNDS <span>LIVE</span></h1>
          <p className="match-subtitle">SQUAD TELEMETRY <span>／</span> MATCH SIMULATION</p>
        </div>
        <div className="broadcast-info" aria-label="Match information">
          <div><small>MAP</small><strong>{activeSquad.map}</strong></div>
          <div><small>ZONE</small><strong>{activeSquad.phase}</strong></div>
          <div><small>ALIVE</small><strong>{activeSquad.alive}<i> / 4</i></strong></div>
        </div>
      </section>

      <section className="squad-select" aria-labelledby="squad-select-title">
        <header className="strip-heading">
          <h2 id="squad-select-title"><span>01</span> SQUAD MONITOR</h2>
          <span className="strip-hint">SELECT TEAM <b>↓</b></span>
        </header>

        <div className="squad-list">
          {PUBG_VN_SQUADS.map((squad, index) => (
            <button
              key={squad.id}
              className="squad-option"
              type="button"
              aria-pressed={squadId === squad.id}
              onClick={() => setSquadId(squad.id)}
            >
              <span className="squad-number">0{index + 1}</span>
              <span className="squad-team-code">{squad.code}</span>
              <span className="squad-team-info">
                <strong>{squad.name}</strong>
                <small>{squad.map} <i>·</i> {squad.kills} KILLS</small>
              </span>
              <span className="squad-alive"><b>{squad.alive}</b><small>ALIVE</small></span>
            </button>
          ))}
        </div>
      </section>

      <section className="arena-grid" aria-label="Live match dashboard">
        <PubgTacticalMap map={activeSquad.map} phase={activeSquad.phase} />

        <aside className="match-rail">
          <header className="rail-heading">
            <div>
              <p className="panel-kicker">Squad performance</p>
              <h2>Live telemetry</h2>
            </div>
            <span className="rail-live"><i /> LIVE</span>
          </header>

          <PubgMatchTelemetry key={squadId} squadId={squadId} />

          <section className="match-feed" aria-labelledby="feed-title">
            <header className="feed-heading">
              <h2 id="feed-title">Match feed</h2>
              <span>SIMULATED</span>
            </header>
            <ol className="feed-list">
              <li>
                <span className="feed-icon feed-zone" aria-hidden="true">⌖</span>
                <div><strong>ZONE UPDATE</strong><p>{activeSquad.map} · {activeSquad.phase}</p></div>
                <time>NOW</time>
              </li>
              <li>
                <span className="feed-icon feed-team" aria-hidden="true">◈</span>
                <div><strong>{activeSquad.code} SIGNAL</strong><p>{activeSquad.status}</p></div>
                <time>LIVE</time>
              </li>
              <li>
                <span className="feed-icon feed-kill" aria-hidden="true">✕</span>
                <div><strong>COMBAT RECORD</strong><p>{activeSquad.kills} eliminations · {activeSquad.alive} survivors</p></div>
                <time>LIVE</time>
              </li>
            </ol>
          </section>
        </aside>
      </section>

      <footer className="arena-footer">
        <p><span className="footer-caution">SIMULATION ONLY</span> Dữ liệu minh họa, không phải telemetry trận đấu trực tiếp từ KRAFTON.</p>
        <span>NETWORK DELAY <b>1.8–3.2 SEC</b></span>
      </footer>
    </main>
  );
}

export default App;
