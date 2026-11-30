import { ArrowUpRight, Crosshair, Gauge } from "lucide-react";

export default function EvidenceCard({ clip, index }) {
  return (
    <article className="evidence-card">
      <div className="evidence-card__topline">
        <span className="evidence-card__sequence">{String(index).padStart(2, "0")}</span>
        <span className="evidence-card__type"><span className="live-dot" /> REVIEW COPY</span>
        <ArrowUpRight aria-hidden="true" size={17} />
      </div>

      <div className={`evidence-card__signal evidence-card__signal--${clip.tag.toLowerCase()}`}>
        <div className="signal-grid" aria-hidden="true" />
        <Crosshair aria-hidden="true" className="signal-crosshair" size={42} strokeWidth={1} />
        <span className="signal-readout">SYNTHETIC SAMPLE</span>
        <span className="signal-coordinates">MATCH REVIEW / {clip._id.slice(-2)}</span>
      </div>

      <div className="evidence-card__details">
        <div>
          <p className="evidence-card__player">{clip.tag}</p>
          <h3>{clip.title}</h3>
        </div>
        <div className="evidence-card__metrics">
          <span><Gauge aria-hidden="true" size={14} /> {clip.fps} FPS</span>
          <span><Crosshair aria-hidden="true" size={14} /> {clip.verticalRecoilDeg}°</span>
        </div>
      </div>
      <p className="evidence-card__foot">Review metric only <span>·</span> Not telemetry</p>
    </article>
  );
}
