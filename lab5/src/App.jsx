import { ShieldCheck } from "lucide-react";
import ThemeToggle from "../exercise/exercise-0.1-split-context/ThemeToggle.jsx";

export default function App() {
  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#dashboard" aria-label="Evidence Platform home">
          <span className="brand__mark"><ShieldCheck aria-hidden="true" size={18} /></span>
          <span>FIELDNOTE <small>LAB 05</small></span>
        </a>
        <ThemeToggle />
      </header>
      <section className="intro" id="dashboard">
        <p className="eyebrow">UIT · S3T · LAB 5</p>
        <h1>Evidence, in context.</h1>
        <p className="intro__copy">A classroom workspace for reviewing synthetic match telemetry, discussing findings, and keeping people in control of AI actions.</p>
      </section>
      <p className="data-note">DEMO DATA · NOT VERIFIED PLAYER TELEMETRY</p>
    </main>
  );
}
