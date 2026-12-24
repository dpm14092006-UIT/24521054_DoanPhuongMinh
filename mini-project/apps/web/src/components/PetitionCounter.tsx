import { PetitionSchema, type Petition } from '@s3t/contracts';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { useAuthActions, useAuthState } from '../auth/AuthProvider';
import { apiFetch, errorMessage } from '../lib/api';
import { subscribe } from '../realtime/pusher';

const SignResult = PetitionSchema.extend({ alreadySigned: z.boolean() });
const Live = z.object({ _id: z.string(), count: z.number().int() });
const numberFmt = new Intl.NumberFormat('vi-VN');

export function PetitionCounter({ petitionId }: { petitionId: string }) {
  const auth = useAuthState();
  const { getToken, signIn } = useAuthActions();
  const [petition, setPetition] = useState<Petition | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch(`/petitions/${petitionId}`, PetitionSchema, { signal: ctrl.signal })
      .then(setPetition)
      .catch((err: unknown) => !ctrl.signal.aborted && setError(errorMessage(err)));
    let off: (() => void) | null = null;
    let cancelled = false;
    void subscribe('petitions', {
      updated: (data) => {
        const live = Live.safeParse(data);
        if (live.success && live.data._id === petitionId) setPetition((p) => (p ? { ...p, count: live.data.count } : p));
      },
    }).then((u) => {
      if (cancelled) u?.();
      else off = u;
    });
    return () => {
      cancelled = true;
      ctrl.abort();
      off?.();
    };
  }, [petitionId]);

  const sign = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch(`/petitions/${petitionId}/sign`, SignResult, { method: 'POST', token: await getToken() });
      setPetition(res);
      setMessage(res.alreadySigned ? 'Bạn đã ký kiến nghị này trước đó.' : `Cảm ơn bạn. Đã có ${numberFmt.format(res.count)} chữ ký.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!petition) return <p aria-busy="true">{error || 'Đang tải kiến nghị…'}</p>;
  const pct = Math.min(100, Math.round((petition.count / petition.goal) * 100));
  return (
    <section aria-labelledby="petition-h" className="card">
      <h2 id="petition-h">{petition.title}</h2>
      <label htmlFor="petition-progress">
        {numberFmt.format(petition.count)} / {numberFmt.format(petition.goal)} chữ ký ({pct}%)
      </label>
      <progress id="petition-progress" max={petition.goal} value={petition.count} />
      {auth.status === 'signedIn' ? (
        <button type="button" className="btn btn-primary" onClick={() => void sign()} disabled={busy || petition.signedByMe === true}>
          {petition.signedByMe ? 'Đã ký' : 'Ký kiến nghị'}
        </button>
      ) : (
        <button type="button" className="btn" onClick={() => void signIn()}>
          Đăng nhập để ký
        </button>
      )}
      <p role="status" aria-live="polite" className="muted">
        {message}
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  );
}
