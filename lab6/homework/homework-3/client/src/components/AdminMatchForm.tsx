import { useId, useState, type SubmitEvent } from 'react';
import { ApiError } from '../lib/api';
import { localInputToIso } from '../lib/format';
import { matchFormSchema } from '../lib/schemas';
import { useServices } from '../hooks/useSession';

interface Props {
  teams: string[];
  nextMatchday: number;
  trackedTeam: string;
  onSaved: () => void;
}

const newKey = () => crypto.randomUUID();

export function AdminMatchForm({ teams, nextMatchday, trackedTeam, onSaved }: Props) {
  const { api } = useServices();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per result being entered: a double click or a retry replays instead of duplicating.
  const [idempotencyKey, setIdempotencyKey] = useState(newKey);
  const ids = { md: useId(), home: useId(), away: useId(), hg: useId(), ag: useId(), at: useId() };
  const firstOther = teams.find((t) => t !== trackedTeam) ?? '';

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const parsed = matchFormSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      setStatus(null);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const m = await api.createMatch({ ...parsed.data, playedAt: localInputToIso(parsed.data.playedAt) }, idempotencyKey);
      setStatus(`Saved: MD${m.matchday} ${m.homeTeam} ${m.homeGoals}–${m.awayGoals} ${m.awayTeam}.`);
      setIdempotencyKey(newKey());
      onSaved();
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : 'Could not save the result. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const err = (k: string) =>
    errors[k] ? (
      <p className="error-text" id={`${k}-error`}>
        {errors[k]}
      </p>
    ) : null;

  return (
    <form className="card stack" onSubmit={(e) => void onSubmit(e)} aria-labelledby="admin-title" noValidate>
      <h2 id="admin-title">Enter a result (admin)</h2>
      <div className="grid-2">
        <div className="field">
          <label htmlFor={ids.md}>Matchday</label>
          <input id={ids.md} name="matchday" type="number" min={1} max={60} defaultValue={nextMatchday} inputMode="numeric" />
          {err('matchday')}
        </div>
        <div className="field">
          <label htmlFor={ids.at}>Kick-off</label>
          <input id={ids.at} name="playedAt" type="datetime-local" required aria-invalid={Boolean(errors.playedAt)} />
          {err('playedAt')}
        </div>
        <div className="field">
          <label htmlFor={ids.home}>Home team</label>
          <select id={ids.home} name="homeTeam" defaultValue={trackedTeam}>
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor={ids.away}>Away team</label>
          <select id={ids.away} name="awayTeam" defaultValue={firstOther} aria-invalid={Boolean(errors.awayTeam)}>
            {teams.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          {err('awayTeam')}
        </div>
        <div className="field">
          <label htmlFor={ids.hg}>Home goals</label>
          <input id={ids.hg} name="homeGoals" type="number" min={0} max={30} defaultValue={0} inputMode="numeric" />
          {err('homeGoals')}
        </div>
        <div className="field">
          <label htmlFor={ids.ag}>Away goals</label>
          <input id={ids.ag} name="awayGoals" type="number" min={0} max={30} defaultValue={0} inputMode="numeric" />
          {err('awayGoals')}
        </div>
      </div>
      <button type="submit" className="btn" disabled={busy}>
        {busy ? 'Saving…' : 'Save result'}
      </button>
      <p role="status" className="small">
        {status}
      </p>
    </form>
  );
}
