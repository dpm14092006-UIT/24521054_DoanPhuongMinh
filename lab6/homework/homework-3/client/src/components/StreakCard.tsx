import type { TrackerSummary } from '../lib/schemas';
import { streakHeadline } from '../lib/format';

export function StreakCard({ summary }: { summary: TrackerSummary }) {
  const { losingStreak, longestLosingStreak } = summary;
  const crisis = losingStreak >= 3;
  return (
    <section className={`card streak ${crisis ? 'streak--crisis' : ''}`} aria-labelledby="streak-title">
      <h2 id="streak-title">Losing streak</h2>
      <p className="streak__number" aria-hidden="true">
        {losingStreak}
      </p>
      <p className="streak__headline" data-testid="streak-headline">
        {streakHeadline(losingStreak)}
      </p>
      <p className="muted">
        Longest this season: {longestLosingStreak} {longestLosingStreak === 1 ? 'defeat' : 'defeats'}
      </p>
    </section>
  );
}
