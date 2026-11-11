import './App.css';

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
    </main>
  );
}

export default App;
