import { PostListSchema } from '@s3t/contracts';
import { useEffect } from 'react';
import { useAuthState } from '../auth/AuthProvider';
import { apiFetch, errorMessage } from '../lib/api';
import { useFeedDispatch, useFeedState } from '../state/feed';
import { PostCard } from './PostCard';

export function Feed() {
  const state = useFeedState();
  const auth = useAuthState();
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
            <PostCard post={p} mine={auth.status === 'signedIn' && auth.user.uid === p.authorUid} />
          </li>
        ))}
      </ul>
    </section>
  );
}
