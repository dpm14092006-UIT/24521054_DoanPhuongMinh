import type { TrackerSummary } from '../lib/schemas';
import { bottomGapText, positionChangeText, positionText, secondFromBottomText } from '../lib/format';

export function RelegationPanel({ summary }: { summary: TrackerSummary }) {
  const { team, position, teamsCount, positionChange, previousPosition } = summary;
  const sfb = summary.secondFromBottom;
  const arrow = positionChange > 0 ? '▲' : positionChange < 0 ? '▼' : '■';
  return (
    <section className="card" aria-labelledby="table-title">
      <h2 id="table-title">Table position</h2>
      <p className="big" data-testid="position-text">
        {positionText(team, position, teamsCount)}
      </p>
      <p className={`delta ${positionChange < 0 ? 'delta--down' : positionChange > 0 ? 'delta--up' : ''}`}>
        <span aria-hidden="true">{arrow} </span>
        {positionChangeText(positionChange, previousPosition !== null)}
      </p>
      <p className={summary.isSecondFromBottom ? 'alert-text' : ''} data-testid="sfb-text">
        {secondFromBottomText(team, summary.isSecondFromBottom, summary.pointsAboveSecondFromBottom, sfb?.team ?? null)}
      </p>
      <p className="muted">{bottomGapText(summary.pointsAboveBottom)}</p>
    </section>
  );
}
