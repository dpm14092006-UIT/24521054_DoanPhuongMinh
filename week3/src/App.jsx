import { useState } from 'react';
import './App.css';
import { DeveloperCard } from './components/DeveloperCard.jsx';
import { ScientistDirectory } from './components/ScientistDirectory.jsx';
import { PubgMatchTelemetry } from './components/PubgMatchTelemetry.jsx';
import { DrumMachine } from './homeworks/DrumMachine/DrumMachine.jsx';
import { GrandPiano88 } from './homeworks/GrandPiano88/GrandPiano88.jsx';
import { KraftonPubgVnArena } from './homeworks/KraftonPubgVnArena/KraftonPubgVnArena.jsx';

const VIEWS = [
  { id: 'overview', label: 'Sprints' },
  { id: 'drum', label: 'HW 1 · Drum kit' },
  { id: 'piano', label: 'HW 2 · Grand piano' },
  { id: 'arena', label: 'HW 3 · PVS arena' },
];

function App() {
  const [view, setView] = useState('overview');

  return (
    <>
      <header className="workspace-header">
        <a className="workspace-brand" href="#week3" onClick={() => setView('overview')}>
          WEEK <strong>03</strong>
          <span>INTERACTION ENGINEERING</span>
        </a>
        <nav className="site-nav" aria-label="Week 3 projects">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={view === item.id}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {view === 'piano' ? <GrandPiano88 /> : null}
      {view === 'arena' ? <KraftonPubgVnArena /> : null}

      {view === 'overview' ? (
        <main className="submission-shell" id="week3">
          <header className="site-header">
            <p className="site-kicker">ACCESSIBLE UI · DERIVED STATE · LIVE SIMULATION</p>
            <h1>Week 3 submission</h1>
            <p className="site-intro">
              Three React sprints and three focused homeworks in one reviewable workspace.
            </p>
          </header>
          <section className="sprint-section" id="sprint-1" aria-labelledby="sprint-1-title">
            <header className="section-heading">
              <p className="panel-kicker">SPRINT 01</p>
              <h2 id="sprint-1-title">Semantic developer profile</h2>
            </header>
            <DeveloperCard />
          </section>
          <section className="sprint-section" id="sprint-2" aria-labelledby="sprint-2-title">
            <header className="section-heading">
              <p className="panel-kicker">SPRINT 02</p>
              <h2 id="sprint-2-title">Derived directory</h2>
            </header>
            <ScientistDirectory />
          </section>
          <section className="sprint-section" id="sprint-3" aria-labelledby="sprint-3-title">
            <header className="section-heading">
              <p className="panel-kicker">SPRINT 03</p>
              <h2 id="sprint-3-title">KRAFTON PUBG VN telemetry</h2>
            </header>
            <PubgMatchTelemetry />
          </section>
        </main>
      ) : null}

      {view === 'drum' ? (
        <main className="homework-shell">
          <header className="homework-heading">
            <p className="site-kicker">HOMEWORK 01 · WCAG 2.2 AA</p>
            <h1>Production studio drum kit</h1>
          </header>
          <DrumMachine />
        </main>
      ) : null}
    </>
  );
}

export default App;
