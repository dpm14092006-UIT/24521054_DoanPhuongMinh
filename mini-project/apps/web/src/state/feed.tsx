import { PostSchema, type Post } from '@s3t/contracts';
import { createContext, use, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { subscribe } from '../realtime/pusher';

export type FeedState = { status: 'loading' | 'ready' | 'error'; posts: Post[]; error?: string };
export type FeedAction =
  | { type: 'loaded'; posts: Post[] }
  | { type: 'failed'; error: string }
  | { type: 'upsert'; post: Post };

/**
 * Gộp bài trùng theo _id VÀ clientRequestId: bài mình vừa đăng có thể tới hai lần
 * (phản hồi POST và sự kiện Pusher). Mới nhất đứng đầu.
 */
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'loaded':
      return { status: 'ready', posts: action.posts };
    case 'failed':
      return { ...state, status: 'error', error: action.error };
    case 'upsert': {
      const rest = state.posts.filter((p) => p._id !== action.post._id && p.clientRequestId !== action.post.clientRequestId);
      const posts = [action.post, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
      return { ...state, posts };
    }
  }
}

const FeedStateContext = createContext<FeedState | null>(null);
const FeedDispatchContext = createContext<Dispatch<FeedAction> | null>(null);

export function FeedProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(feedReducer, { status: 'loading', posts: [] });

  useEffect(() => {
    let off: (() => void) | null = null;
    let cancelled = false;
    void subscribe('posts', 'inserted', (data) => {
      const parsed = PostSchema.safeParse(data);
      if (parsed.success) dispatch({ type: 'upsert', post: parsed.data });
    }).then((u) => {
      if (cancelled) u?.();
      else off = u;
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, []);

  return (
    <FeedDispatchContext value={dispatch}>
      <FeedStateContext value={state}>{children}</FeedStateContext>
    </FeedDispatchContext>
  );
}

export function useFeedState() {
  const ctx = use(FeedStateContext);
  if (!ctx) throw new Error('useFeedState phải nằm trong FeedProvider');
  return ctx;
}
export function useFeedDispatch() {
  const ctx = use(FeedDispatchContext);
  if (!ctx) throw new Error('useFeedDispatch phải nằm trong FeedProvider');
  return ctx;
}
