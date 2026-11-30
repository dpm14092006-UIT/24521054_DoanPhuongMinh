import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { useAppDispatch, useAppState } from "../exercise-0.1-split-context/AppProvider.jsx";
import EvidenceCard from "./EvidenceCard.jsx";
import "./EvidenceGrid.css";

export default function EvidenceGrid() {
  const dispatch = useAppDispatch();
  const { evidenceList, filterTag, currentPage, pageSize } = useAppState();

  const filteredClips = evidenceList.filter((clip) => !filterTag || clip.tag === filterTag);
  const totalPages = Math.ceil(filteredClips.length / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const visibleClips = filteredClips.slice(startIndex, startIndex + pageSize);

  function movePage(nextPage) {
    dispatch({ type: "SET_PAGE", payload: Math.min(Math.max(nextPage, 1), totalPages) });
  }

  return (
    <section className="evidence-section" aria-labelledby="evidence-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">01 / CLIP INDEX</p>
          <h2 id="evidence-heading">Evidence archive</h2>
        </div>
        <label className="filter-control">
          <SlidersHorizontal aria-hidden="true" size={16} />
          <span className="visually-hidden">Filter clips by player</span>
          <select
            aria-label="Filter clips by player"
            value={filterTag}
            onChange={(event) => dispatch({ type: "SET_FILTER", payload: event.target.value })}
          >
            <option value="">All players</option>
            <option value="Himass">Himass</option>
            <option value="TanVuu">TanVuu</option>
          </select>
        </label>
      </div>

      <div className="evidence-grid" aria-live="polite">
        {visibleClips.map((clip, index) => (
          <EvidenceCard key={clip._id} clip={clip} index={startIndex + index + 1} />
        ))}
      </div>

      {visibleClips.length === 0 && (
        <p className="empty-state">No clips match this filter.</p>
      )}

      <footer className="pagination-bar">
        <span className="pagination-count">
          {filteredClips.length} records <i>·</i> page {currentPage} of {totalPages}
        </span>
        <nav className="pagination-controls" aria-label="Evidence pages">
          <button type="button" onClick={() => movePage(currentPage - 1)} disabled={currentPage <= 1} aria-label="Previous page">
            <ChevronLeft aria-hidden="true" size={17} /><span>Previous</span>
          </button>
          <span className="pagination-current">{String(currentPage).padStart(2, "0")} <i>/</i> {String(totalPages).padStart(2, "0")}</span>
          <button type="button" onClick={() => movePage(currentPage + 1)} disabled={currentPage >= totalPages} aria-label="Next page">
            <span>Next</span><ChevronRight aria-hidden="true" size={17} />
          </button>
        </nav>
      </footer>
    </section>
  );
}
