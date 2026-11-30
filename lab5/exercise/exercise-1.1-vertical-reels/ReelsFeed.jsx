import { useEffect, useState } from "react";
import { ArrowDown, Clapperboard } from "lucide-react";
import { mockClips } from "../exercise-0.2-derived-pagination/mockClips.js";
import ReelCard from "./ReelCard.jsx";
import "./Reels.css";

export default function ReelsFeed() {
  const [clips, setClips] = useState([]);
  const [feedNote, setFeedNote] = useState("Loading reel index…");
  const [actionMessage, setActionMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    fetch(`${import.meta.env.VITE_API_URL || ""}/api/v2/reels`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error("Reel service is not available yet.");
        return response.json();
      })
      .then((records) => {
        if (!Array.isArray(records) || records.length === 0) throw new Error("No saved clips yet.");
        setClips(records);
        setFeedNote(records.some((record) => record.demoMode)
          ? "In-memory demo mode · counters reset when the server stops"
          : records.some((record) => record.isDemo)
            ? "Synthetic sample records · replace with verified footage and telemetry"
            : "Connected to saved reel records");
      })
      .catch((error) => {
        if (error.name === "AbortError") return;
        setClips(mockClips);
        setFeedNote("Preview mode · connect the API to use saved reel records");
      });

    return () => controller.abort();
  }, []);

  async function handleEndorse(id) {
    setActionMessage("");
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || ""}/api/v2/reels/${id}/endorse`, { method: "PATCH" });
      if (!response.ok) throw new Error("The API could not record this endorsement. Start the local server first.");
      const updatedClip = await response.json();
      setClips((current) => current.map((clip) => clip._id === id ? { ...clip, ...updatedClip } : clip));
      if (updatedClip.demoMode) setActionMessage("Demo counter updated in memory; it is not persisted.");
      else setActionMessage("Endorsement saved.");
    } catch (error) {
      setActionMessage(error.message);
    }
  }

  return (
    <section className="reels-workspace" aria-labelledby="reels-heading">
      <div className="reels-intro">
        <div>
          <p className="eyebrow">02 / VERTICAL REVIEW</p>
          <h2 id="reels-heading"><Clapperboard aria-hidden="true" size={23} /> Reels feed</h2>
          <p>Muted previews start when a card is mostly in view and pause when you scroll away.</p>
        </div>
        <span className="reels-scroll-hint"><ArrowDown aria-hidden="true" size={15} /> SCROLL TO REVIEW</span>
      </div>
      <p className="reels-status" aria-live="polite">{feedNote}</p>
      {actionMessage && <p className="reels-action-message" role="status">{actionMessage}</p>}
      <div className="reels-feed" aria-label="Vertical reel previews">
        {clips.map((clip) => <ReelCard key={clip._id} clip={clip} onEndorse={handleEndorse} />)}
      </div>
    </section>
  );
}
