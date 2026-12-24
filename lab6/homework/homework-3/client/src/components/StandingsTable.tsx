import type { Outcome, StandingRow } from '../lib/schemas';
import { OUTCOME_LABEL } from '../lib/format';

function Form({ form }: { form: Outcome[] }) {
  const label = form.length ? `Last ${form.length}: ${form.map((o) => OUTCOME_LABEL[o]).join(', ')}` : 'No matches yet';
  return (
    <span className="form" role="img" aria-label={label}>
      {form.map((o, i) => (
        <span key={i} className={`form__pip form__pip--${o}`} aria-hidden="true">
          {o}
        </span>
      ))}
    </span>
  );
}

export function StandingsTable({ rows, team }: { rows: StandingRow[]; team: string }) {
  const sfbPosition = rows.length >= 2 ? rows.length - 1 : null;
  return (
    <section className="card card--wide" aria-labelledby="standings-title">
      <h2 id="standings-title">League table</h2>
      {/* Focusable so keyboard users can scroll the table on small screens (axe: scrollable-region-focusable). */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="League table, scrollable">
        <table>
          <caption className="sr-only">
            League standings. {team} is highlighted; the dashed line marks the 2nd-from-bottom place.
          </caption>
          <thead>
            <tr>
              <th scope="col">Pos</th>
              <th scope="col">Club</th>
              <th scope="col"><abbr title="Played">P</abbr></th>
              <th scope="col"><abbr title="Won">W</abbr></th>
              <th scope="col"><abbr title="Drawn">D</abbr></th>
              <th scope="col"><abbr title="Lost">L</abbr></th>
              <th scope="col"><abbr title="Goal difference">GD</abbr></th>
              <th scope="col"><abbr title="Points">Pts</abbr></th>
              <th scope="col">Form</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const tracked = r.team === team;
              const classes = [tracked ? 'row--tracked' : '', r.position === sfbPosition ? 'row--sfb' : '']
                .filter(Boolean)
                .join(' ');
              return (
                <tr key={r.team} className={classes || undefined} aria-current={tracked ? 'true' : undefined}>
                  <td>{r.position}</td>
                  <th scope="row">
                    {r.team}
                    {tracked && <span className="sr-only"> (tracked club)</span>}
                  </th>
                  <td>{r.played}</td>
                  <td>{r.won}</td>
                  <td>{r.drawn}</td>
                  <td>{r.lost}</td>
                  <td>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                  <td>
                    <strong>{r.points}</strong>
                  </td>
                  <td>
                    <Form form={r.form} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
