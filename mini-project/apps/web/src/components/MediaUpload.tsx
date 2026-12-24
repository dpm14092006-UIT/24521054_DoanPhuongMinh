import { CreatePostSchema, MAX_CAPTION, PostSchema } from '@s3t/contracts';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { useAuthActions, useAuthState } from '../auth/AuthProvider';
import { apiFetch, errorMessage } from '../lib/api';
import { precheck, uploadDirect } from '../lib/upload';
import { useFeedDispatch } from '../state/feed';

type Phase = { kind: 'idle' } | { kind: 'busy'; step: string } | { kind: 'done' } | { kind: 'error'; message: string };

export function MediaUpload() {
  const auth = useAuthState();
  const { getToken, signIn } = useAuthActions();
  const dispatch = useFeedDispatch();
  const id = useId();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [track, setTrack] = useState<'A' | 'B'>('B');
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  if (auth.status !== 'signedIn') {
    return (
      <section aria-labelledby={`${id}-h`} className="card">
        <h2 id={`${id}-h`}>Đăng bài</h2>
        <p>Đăng nhập để đăng ảnh lên bảng tin.</p>
        <button type="button" className="btn btn-primary" onClick={() => void signIn()}>
          Đăng nhập để đăng bài
        </button>
      </section>
    );
  }

  const onFile = async (f: File | null) => {
    setFile(null);
    if (!f) return;
    try {
      await precheck(f);
      setFile(f);
      setPhase({ kind: 'idle' });
    } catch (err) {
      setPhase({ kind: 'error', message: errorMessage(err) });
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clientRequestId = crypto.randomUUID();
    const draft = CreatePostSchema.pick({ caption: true }).safeParse({ caption });
    if (!draft.success) {
      setPhase({ kind: 'error', message: draft.error.issues[0]?.message ?? 'Chú thích chưa hợp lệ.' });
      return;
    }
    if (!file) {
      setPhase({ kind: 'error', message: 'Hãy chọn một ảnh.' });
      return;
    }
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const token = await getToken();
      setPhase({ kind: 'busy', step: 'Đang tải ảnh thẳng lên Cloudinary…' });
      const mediaUrl = await uploadDirect(file, token, ctrl.signal);
      setPhase({ kind: 'busy', step: 'Đang lưu bài…' });
      const body = CreatePostSchema.parse({ caption: draft.data.caption, mediaUrl, track, clientRequestId });
      const post = await apiFetch('/posts', PostSchema, { method: 'POST', token, body, signal: ctrl.signal });
      dispatch({ type: 'upsert', post });
      setCaption('');
      setFile(null);
      setPhase({ kind: 'done' });
    } catch (err) {
      setPhase({ kind: 'error', message: errorMessage(err) });
    }
  };

  const busy = phase.kind === 'busy';
  return (
    <section aria-labelledby={`${id}-h`} className="card">
      <h2 id={`${id}-h`}>Đăng bài</h2>
      <form onSubmit={(e) => void onSubmit(e)} noValidate>
        <div className="field">
          <label htmlFor={`${id}-file`}>Ảnh (JPG, PNG hoặc WebP, tối đa 5 MB)</label>
          <input
            id={`${id}-file`}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void onFile(e.currentTarget.files?.[0] ?? null)}
            disabled={busy}
          />
        </div>
        <div className="field">
          <label htmlFor={`${id}-cap`}>Chú thích</label>
          <textarea
            id={`${id}-cap`}
            value={caption}
            maxLength={MAX_CAPTION}
            rows={3}
            aria-describedby={`${id}-count`}
            onChange={(e) => setCaption(e.currentTarget.value)}
            disabled={busy}
          />
          <p id={`${id}-count`} className="muted">
            {caption.length}/{MAX_CAPTION} ký tự
          </p>
        </div>
        <fieldset className="field">
          <legend>Chủ đề</legend>
          <label className="choice">
            <input type="radio" name={`${id}-track`} checked={track === 'A'} onChange={() => setTrack('A')} /> Hồ sơ cộng đồng
          </label>
          <label className="choice">
            <input type="radio" name={`${id}-track`} checked={track === 'B'} onChange={() => setTrack('B')} /> Man Dan FC
          </label>
        </fieldset>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Đang đăng…' : 'Đăng bài'}
        </button>
      </form>
      <p role="status" aria-live="polite" className="muted">
        {phase.kind === 'busy' ? phase.step : phase.kind === 'done' ? 'Đã đăng bài.' : ''}
      </p>
      {phase.kind === 'error' && (
        <p role="alert" className="error">
          {phase.message}
        </p>
      )}
    </section>
  );
}
