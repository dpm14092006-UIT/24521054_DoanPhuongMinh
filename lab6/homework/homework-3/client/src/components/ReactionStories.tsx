import type { Reaction, TeamMatch } from '../lib/schemas';
import { MOOD_ICON, MOOD_LABEL, timeAgo } from '../lib/format';

export function ReactionStories({ reactions, matches }: { reactions: Reaction[]; matches: TeamMatch[] }) {
  const label = (matchId: string) => {
    const m = matches.find((x) => x.id === matchId);
    return m ? `MD${m.matchday} ${m.venue === 'home' ? 'vs' : 'at'} ${m.opponent}` : 'Earlier match';
  };
  return (
    <section className="card card--wide" aria-labelledby="stories-title">
      <h2 id="stories-title">Fan reaction stories</h2>
      {reactions.length === 0 ? (
        <p className="muted">No stories yet. Be the first to react after the match.</p>
      ) : (
        <ul className="stories" aria-live="polite" aria-relevant="additions">
          {reactions.map((r) => (
            <li key={r.id} className={`story story--${r.mood}`}>
              <p className="story__meta">
                <span aria-hidden="true">{MOOD_ICON[r.mood]} </span>
                <strong>{MOOD_LABEL[r.mood]}</strong> · {r.authorName} · {label(r.matchId)} ·{' '}
                <time dateTime={r.createdAt}>{timeAgo(r.createdAt)}</time>
              </p>
              <p className="story__text">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
