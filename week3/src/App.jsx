import './App.css';
import { DeveloperCard } from './components/DeveloperCard.jsx';
import { ScientistDirectory } from './components/ScientistDirectory.jsx';
import { PubgMatchTelemetry } from './components/PubgMatchTelemetry.jsx';
import { DrumMachine } from './homeworks/DrumMachine/DrumMachine.jsx';

function App() {
  return (
    <main className="submission-shell">
      <header className="site-header">
        <p className="site-kicker">WEEK 03 · INTERACTION ENGINEERING</p>
        <h1>Studio systems</h1>
        <p className="site-intro">
          Accessible interfaces, resilient events, and production-minded React.
        </p>
      </header>
      <nav className="site-nav" aria-label="Submission sections">
        <a href="#sprint-1">Sprint 1</a>
        <a href="#sprint-2">Sprint 2</a>
        <a href="#sprint-3">Sprint 3</a>
        <a href="#hw1">HW 1</a>
      </nav>
      <section className="welcome-panel" aria-labelledby="welcome-title">
        <p className="panel-kicker">SUBMISSION WORKSPACE</p>
        <h2 id="welcome-title">The week 3 project is ready.</h2>
        <p>Each sprint and homework has a dedicated place in this project.</p>
      </section>
      <section className="sprint-section" id="sprint-1" aria-labelledby="sprint-1-title">
        <header className="section-heading">
          <p className="panel-kicker">SPRINT 01</p>
          <h2 id="sprint-1-title">Developer profile</h2>
        </header>
        <DeveloperCard />
      </section>
      <section className="sprint-section" id="sprint-2" aria-labelledby="sprint-2-title">
        <header className="section-heading">
          <p className="panel-kicker">SPRINT 02</p>
          <h2 id="sprint-2-title">Derived data</h2>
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
      <section className="sprint-section" id="hw1" aria-labelledby="hw1-title">
        <header className="section-heading">
          <p className="panel-kicker">HOMEWORK 01</p>
          <h2 id="hw1-title">Production studio drum kit</h2>
        </header>
        <DrumMachine />
      </section>
    </main>
  );
}

export default App;
