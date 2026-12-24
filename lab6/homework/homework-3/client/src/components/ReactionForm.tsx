import { useId, useState, type SubmitEvent } from 'react';
import { ApiError } from '../lib/api';
import { MOOD_ICON, MOOD_LABEL, OUTCOME_LABEL, scoreLine } from '../lib/format';
import { MOODS, reactionFormSchema, type Reaction, type TeamMatch } from '../lib/schemas';
import { useServices } from '../hooks/useSession';

interface Props {
  matches: TeamMatch[];
  onPosted: (r: Reaction) => void;
}

export function ReactionForm({ matches, onPosted }: Props) {
  const { api } = useServices();
  const [text, setText] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const matchField = useId();
  const textField = useId();
  const countId = useId();

  const onSubmit = async (e: SubmitEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const parsed = reactionFormSchema.safeParse({
      matchId: data.get('matchId'),
      mood: data.get('mood'),
      text: data.get('text'),
    });
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      setStatus(null);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const reaction = await api.postReaction(parsed.data);
      onPosted(reaction);
      setText('');
      setStatus('Your story is live.');
    } catch (err) {
      setStatus(err instanceof ApiError ? err.message : 'Could not post your story. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card stack" onSubmit={(e) => void onSubmit(e)} aria-labelledby="react-title" noValidate>
      <h2 id="react-title">Post your reaction</h2>
      <div className="field">
        <label htmlFor={matchField}>Match</label>
        <select id={matchField} name="matchId" defaultValue={matches[0]?.id ?? ''} aria-invalid={Boolean(errors.matchId)}>
          {matches.map((m) => (
            <option key={m.id} value={m.id}>
              MD{m.matchday} {m.venue === 'home' ? 'vs' : 'at'} {m.opponent} ({OUTCOME_LABEL[m.outcome]} {scoreLine(m.goalsFor, m.goalsAgainst)})
            </option>
          ))}
        </select>
        {errors.matchId && <p className="error-text">{errors.matchId}</p>}
      </div>
      <fieldset className="moods">
        <legend>Mood</legend>
        {MOODS.map((mood, i) => (
          <label key={mood} className="mood">
            <input type="radio" name="mood" value={mood} defaultChecked={i === 0} />
            <span aria-hidden="true">{MOOD_ICON[mood]}</span> {MOOD_LABEL[mood]}
          </label>
        ))}
      </fieldset>
      <div className="field">
        <label htmlFor={textField}>Your story</label>
        <textarea
          id={textField}
          name="text"
          rows={3}
          maxLength={280}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
          }}
          aria-describedby={countId}
          aria-invalid={Boolean(errors.text)}
        />
        <p id={countId} className="muted small">
          {280 - text.length} characters left
        </p>
        {errors.text && <p className="error-text">{errors.text}</p>}
      </div>
      <button type="submit" className="btn" disabled={busy || matches.length === 0}>
        {busy ? 'Posting…' : 'Post story'}
      </button>
      <p role="status" className="small">
        {status}
      </p>
    </form>
  );
}
