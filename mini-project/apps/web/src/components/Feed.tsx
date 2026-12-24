import { PostListSchema } from '@s3t/contracts';
import { useEffect } from 'react';
import { apiFetch, errorMessage } from '../lib/api';
import { useFeedDispatch, useFeedState } from '../state/feed';

const timeFmt = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

export function Feed() {
  const state = useFeedState();
  const dispatch = useFeedDispatch();

  useEffect(() => {
    const ctrl = new AbortController();
    apiFetch('/posts', PostListSchema, { signal: ctrl.signal })
      .then((posts) => dispatch({ type: 'loaded', posts }))
      .catch((err: unknown) => {
        if (!ctrl.signal.aborted) dispatch({ type: 'failed', error: errorMessage(err) });
      });
    return () => ctrl.abort();
  }, [dispatch]);

  return (
    <section aria-labelledby="feed-h" aria-busy={state.status === 'loading'}>
      <h2 id="feed-h">Bảng tin</h2>
      {state.status === 'error' && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      {state.status === 'ready' && state.posts.length === 0 && <p>Chưa có bài nào. Hãy là người đăng đầu tiên.</p>}
      <ul className="feed" aria-label="Danh sách bài đăng">
        {state.posts.map((p) => (
          <li key={p._id} className="feed-item">
            <article aria-labelledby={`post-${p._id}`}>
              <img src={p.mediaUrl} alt={`Ảnh của ${p.username}: ${p.caption}`} width={480} height={360} loading="lazy" decoding="async" />
              <div className="feed-body">
                <h3 id={`post-${p._id}`}>{p.username}</h3>
                <p>{p.caption}</p>
                <p className="muted">
                  <span className="tag">{p.track === 'A' ? 'Hồ sơ cộng đồng' : 'Man Dan FC'}</span>{' '}
                  <time dateTime={p.createdAt}>{timeFmt.format(new Date(p.createdAt))}</time>
                </p>
              </div>
            </article>
          </li>
        ))}
      </ul>
    </section>
  );
}
