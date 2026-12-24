import { MAX_CAPTION, PostSchema, UpdatePostSchema, type Post } from '@s3t/contracts';
import { useId, useState, type FormEvent } from 'react';
import { z } from 'zod';
import { useAuthActions } from '../auth/AuthProvider';
import { apiFetch, errorMessage } from '../lib/api';
import { useFeedDispatch } from '../state/feed';

const timeFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

type Mode = 'view' | 'edit' | 'confirm-delete';

/** Một bài trong bảng tin. Tác giả có thêm nút Sửa chú thích và Xoá (xoá phải bấm xác nhận). */
export function PostCard({ post, mine }: { post: Post; mine: boolean }) {
  const dispatch = useFeedDispatch();
  const { getToken } = useAuthActions();
  const id = useId();
  const [mode, setMode] = useState<Mode>('view');
  const [draft, setDraft] = useState(post.caption);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    const parsed = UpdatePostSchema.safeParse({ caption: draft });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Chú thích chưa hợp lệ.');
      return;
    }
    void run(async () => {
      const updated = await apiFetch(`/posts/${post._id}`, PostSchema, { method: 'PATCH', token: await getToken(), body: parsed.data });
      dispatch({ type: 'upsert', post: updated });
      setMode('view');
    });
  };

  const remove = () =>
    void run(async () => {
      await apiFetch(`/posts/${post._id}`, z.null(), { method: 'DELETE', token: await getToken() });
      dispatch({ type: 'remove', id: post._id });
    });

  return (
    <article aria-labelledby={`${id}-author`}>
      <img src={post.mediaUrl} alt={`Ảnh của ${post.username}: ${post.caption}`} width={480} height={360} loading="lazy" decoding="async" />
      <div className="feed-body">
        <h3 id={`${id}-author`}>{post.username}</h3>
        {mode === 'edit' ? (
          <form onSubmit={save} className="field" noValidate>
            <label htmlFor={`${id}-edit`}>Sửa chú thích</label>
            <textarea id={`${id}-edit`} rows={3} maxLength={MAX_CAPTION} value={draft} onChange={(e) => setDraft(e.currentTarget.value)} />
            <div className="row">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                Lưu
              </button>
              <button type="button" className="btn" onClick={() => setMode('view')}>
                Huỷ
              </button>
            </div>
          </form>
        ) : (
          <p>{post.caption}</p>
        )}
        <p className="muted">
          <span className="tag">{post.track === 'A' ? 'Hồ sơ cộng đồng' : 'Man Dan FC'}</span>{' '}
          <time dateTime={post.createdAt}>{timeFmt.format(new Date(post.createdAt))}</time>
        </p>
        {mine && mode === 'view' && (
          <div className="row">
            <button
              type="button"
              className="btn"
              onClick={() => {
                setDraft(post.caption);
                setMode('edit');
              }}
            >
              Sửa
            </button>
            <button type="button" className="btn" onClick={() => setMode('confirm-delete')}>
              Xoá
            </button>
          </div>
        )}
        {mode === 'confirm-delete' && (
          <div className="row" role="group" aria-label="Xác nhận xoá bài">
            <span>Xoá hẳn bài này?</span>
            <button type="button" className="btn btn-primary" onClick={remove} disabled={busy}>
              Xác nhận xoá
            </button>
            <button type="button" className="btn" onClick={() => setMode('view')}>
              Giữ lại
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
