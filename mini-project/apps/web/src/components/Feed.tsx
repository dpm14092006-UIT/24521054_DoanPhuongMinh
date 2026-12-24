import { PostListSchema } from '@s3t/contracts';
import { useEffect, useMemo, useState } from 'react';
import { useAuthState } from '../auth/AuthProvider';
import { apiFetch, errorMessage } from '../lib/api';
import { useFeedDispatch, useFeedState } from '../state/feed';
import { PostCard } from './PostCard';

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'A', label: 'Hồ sơ cộng đồng' },
  { value: 'B', label: 'Man Dan FC' },
] as const;
type Filter = (typeof FILTERS)[number]['value'];

export function Feed() {
  const state = useFeedState();
  const auth = useAuthState();
  const [filter, setFilter] = useState<Filter>('all');
  // Danh sách hiển thị suy ra từ state, không lưu thêm bản sao.
  const visible = useMemo(() => (filter === 'all' ? state.posts : state.posts.filter((p) => p.track === filter)), [state.posts, filter]);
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
      <div className="row" role="group" aria-label="Lọc theo chủ đề">
        {FILTERS.map((f) => (
          <button key={f.value} type="button" className={filter === f.value ? 'btn btn-primary' : 'btn'} aria-pressed={filter === f.value} onClick={() => setFilter(f.value)}>
            {f.label}
          </button>
        ))}
      </div>
      {state.status === 'error' && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      {state.status === 'ready' && visible.length === 0 && <p>{state.posts.length === 0 ? 'Chưa có bài nào. Hãy là người đăng đầu tiên.' : 'Không có bài nào thuộc chủ đề này.'}</p>}
      <ul className="feed" aria-label="Danh sách bài đăng">
        {visible.map((p) => (
          <li key={p._id} className="feed-item">
            <PostCard post={p} mine={auth.status === 'signedIn' && auth.user.uid === p.authorUid} />
          </li>
        ))}
      </ul>
    </section>
  );
}
