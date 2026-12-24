import { ReactionResultSchema, StreakSchema, currentLosingStreak, deltaToSecondFromBottom, rankTable, type Streak } from '@s3t/contracts';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { useAuthActions, useAuthState } from '../auth/AuthProvider';
import { SampleNotice } from '../components/SampleNotice';
import { apiFetch, errorMessage } from '../lib/api';
import { subscribe } from '../realtime/pusher';
import { usePageTitle } from '../lib/usePageTitle';

const TEAM = 'Man Dan FC';

export default function ManDanPage() {
  usePageTitle('Man Dan Crisis Tracker');
  const auth = useAuthState();
  const { getToken, signIn } = useAuthActions();
  const id = useId();
  const [data, setData] = useState<Streak | null>(null);
  const [error, setError] = useState('');
  const [text, setText] = useState('');
  const [status, setStatus] = useState('');

  // Tăng version để tải lại (sau khi gửi lời bình hoặc khi Pusher báo có lời bình mới).
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch(`/streak/${encodeURIComponent(TEAM)}`, StreakSchema, { signal: ctrl.signal })
      .then(setData)
      .catch((err: unknown) => !ctrl.signal.aborted && setError(errorMessage(err)));
    return () => ctrl.abort();
  }, [version]);

  useEffect(() => {
    let off: (() => void) | null = null;
    let cancelled = false;
    void subscribe('mandan', { reaction: () => setVersion((v) => v + 1) }).then((u) => {
      if (cancelled) u?.();
      else off = u;
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, []);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = z.string().trim().min(1, 'Hãy viết gì đó.').max(200, 'Tối đa 200 ký tự.').safeParse(text);
    if (!parsed.success) {
      setStatus(parsed.error.issues[0]?.message ?? '');
      return;
    }
    try {
      await apiFetch(`/streak/${encodeURIComponent(TEAM)}/reactions`, ReactionResultSchema, {
        method: 'POST',
        token: await getToken(),
        body: { text: parsed.data, clientRequestId: crypto.randomUUID() },
      });
      setText('');
      setStatus('Đã gửi lời bình.');
      setVersion((v) => v + 1);
    } catch (err) {
      setStatus(errorMessage(err));
    }
  };

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!data) return <p aria-busy="true">Đang tải dữ liệu đội…</p>;
  const streak = currentLosingStreak(data.matches);
  const ranked = rankTable(data.table);
  const { position, secondFromBottom, delta } = deltaToSecondFromBottom(data.table, TEAM);
  const lastGap = (ranked.find((r) => r.team === TEAM)?.points ?? 0) - (ranked.at(-1)?.points ?? 0);

  return (
    <>
      <h1>Man Dan Crisis Tracker</h1>
      {data.isSample && <SampleNotice />}
      <dl className="stats">
        <div>
          <dt>Chuỗi thua hiện tại</dt>
          <dd>{streak} trận</dd>
        </div>
        <div>
          <dt>Vị trí</dt>
          <dd>
            {position}/{ranked.length}
          </dd>
        </div>
        <div>
          {secondFromBottom.team === TEAM ? (
            <>
              <dt>Khoảng cách tới đội cuối bảng</dt>
              <dd>Đang đứng áp chót, hơn {lastGap} điểm</dd>
            </>
          ) : (
            <>
              <dt>Cách đội áp chót ({secondFromBottom.team})</dt>
              <dd>{delta >= 0 ? `hơn ${delta} điểm` : `kém ${-delta} điểm`}</dd>
            </>
          )}
        </div>
      </dl>
      <div className="table-wrap" role="region" aria-labelledby={`${id}-cap`} tabIndex={0}>
        <table>
          <caption id={`${id}-cap`}>Bảng xếp hạng (dữ liệu mẫu)</caption>
          <thead>
            <tr>
              <th scope="col">Hạng</th>
              <th scope="col">Đội</th>
              <th scope="col">Trận</th>
              <th scope="col">Hiệu số</th>
              <th scope="col">Điểm</th>
            </tr>
          </thead>
          <tbody>
            {ranked.map((r, i) => (
              <tr key={r.team} aria-current={r.team === TEAM ? 'true' : undefined}>
                <td>{i + 1}</td>
                <th scope="row">{r.team}</th>
                <td>{r.played}</td>
                <td>{r.goalDiff}</td>
                <td>{r.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section aria-labelledby={`${id}-fans`} className="card">
        <h2 id={`${id}-fans`}>Người hâm mộ nói gì</h2>
        {auth.status === 'signedIn' ? (
          <form onSubmit={(e) => void send(e)} className="row">
            <label htmlFor={`${id}-text`} className="sr-only">
              Lời bình của bạn
            </label>
            <input id={`${id}-text`} value={text} maxLength={200} onChange={(e) => setText(e.currentTarget.value)} placeholder="Viết lời bình…" />
            <button type="submit" className="btn btn-primary">
              Gửi
            </button>
          </form>
        ) : (
          <button type="button" className="btn" onClick={() => void signIn()}>
            Đăng nhập để bình luận
          </button>
        )}
        <p role="status" aria-live="polite" className="muted">
          {status}
        </p>
        <ul className="reactions">
          {data.reactions.map((r) => (
            <li key={r._id}>
              <strong>{r.author}:</strong> {r.text}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
