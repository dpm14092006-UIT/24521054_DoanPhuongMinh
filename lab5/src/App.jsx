import { ShieldCheck } from "lucide-react";
import ThemeToggle from "../exercise/exercise-0.1-split-context/ThemeToggle.jsx";
import EvidenceGrid from "../exercise/exercise-0.2-derived-pagination/EvidenceGrid.jsx";
import ReelsFeed from "../exercise/exercise-1.1-vertical-reels/ReelsFeed.jsx";
import { useAppDispatch, useAppState } from "../exercise/exercise-0.1-split-context/AppProvider.jsx";
import LoginButton from "../exercise/exercise-2.1-auth-realtime/LoginButton.jsx";
import ChatWorkspace from "../exercise/exercise-2.2-change-stream-chat/ChatWorkspace.jsx";
import EvidenceMcpTool from "../exercise/exercise-3.1-readonly-webmcp/EvidenceMcpTool.jsx";
import useWebMcpChatTools from "../exercise/exercise-3.2-consent-agent-discovery/useWebMcpChatTools.jsx";

export default function App() {
  const { activeTab } = useAppState();
  const dispatch = useAppDispatch();
  const isDashboard = activeTab === "dashboard";
  const isReels = activeTab === "reels";
  const chatTools = useWebMcpChatTools();

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#dashboard" aria-label="Evidence Platform home">
          <span className="brand__mark"><ShieldCheck aria-hidden="true" size={18} /></span>
            <span>FIELDNOTE <small>LAB 05</small></span>
        </a>
        <nav className="top-navigation" aria-label="Main navigation">
          <button type="button" aria-current={isDashboard ? "page" : undefined} onClick={() => dispatch({ type: "SET_TAB", payload: "dashboard" })}>Dashboard <span>01</span></button>
          <button type="button" aria-current={isReels ? "page" : undefined} onClick={() => dispatch({ type: "SET_TAB", payload: "reels" })}>Reels <span>02</span></button>
          <button type="button" aria-current={activeTab === "chat" ? "page" : undefined} onClick={() => dispatch({ type: "SET_TAB", payload: "chat" })}>Chat <span>03</span></button>
        </nav>
        <LoginButton />
        <div className="webmcp-tools">
          <EvidenceMcpTool />
          {chatTools.status}
        </div>
        <ThemeToggle />
      </header>
      {isDashboard ? (
        <>
          <section className="intro" id="dashboard">
            <p className="eyebrow">UIT · S3T · LAB 5</p>
            <h1>Evidence, in context.</h1>
            <p className="intro__copy">A classroom workspace for reviewing synthetic match telemetry, discussing findings, and keeping people in control of AI actions.</p>
          </section>
          <div className="intro-meta">
            <p className="data-note">DEMO DATA · NOT VERIFIED PLAYER TELEMETRY</p>
            <span className="intro-meta__scope">18 SAMPLE RECORDS <i>·</i> 60 FPS TARGET</span>
          </div>
          <EvidenceGrid />
        </>
      ) : isReels ? <ReelsFeed /> : <ChatWorkspace onPreviewConsent={chatTools.previewConsent} />}
      {chatTools.dialog}
    </main>
  );
}
