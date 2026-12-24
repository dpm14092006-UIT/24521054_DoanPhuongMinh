import type { TeamMatch } from '../lib/schemas';
import { OUTCOME_LABEL, scoreLine } from '../lib/format';

export function RecentResults({ matches }: { matches: TeamMatch[] }) {
  return (
    <section className="card" aria-labelledby="recent-title">
      <h2 id="recent-title">Recent results</h2>
      {matches.length === 0 ? (
        <p className="muted">No results yet.</p>
      ) : (
        <ol className="results">
          {matches.map((m) => (
            <li key={m.id} className={`result result--${m.outcome}`}>
              <span className={`badge badge--${m.outcome}`}>{OUTCOME_LABEL[m.outcome]}</span>
              <span>
                MD{m.matchday} · {m.venue === 'home' ? 'vs' : 'at'} {m.opponent}
              </span>
              <span className="result__score">{scoreLine(m.goalsFor, m.goalsAgainst)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
