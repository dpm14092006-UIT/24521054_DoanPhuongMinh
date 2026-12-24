import { PostRefSchema, PostSchema, type Post } from '@s3t/contracts';
import { createContext, use, useEffect, useReducer, type Dispatch, type ReactNode } from 'react';
import { subscribe } from '../realtime/pusher';

export type FeedState = { status: 'loading' | 'ready' | 'error'; posts: Post[]; error?: string };
export type FeedAction =
  | { type: 'loaded'; posts: Post[] }
  | { type: 'failed'; error: string }
  | { type: 'upsert'; post: Post }
  | { type: 'remove'; id: string };

/**
 * Gộp bài trùng theo _id VÀ clientRequestId: bài mình vừa đăng có thể tới hai lần
 * (phản hồi POST và sự kiện Pusher). Mới nhất đứng đầu.
 */
function merge(posts: Post[], post: Post): Post[] {
  const rest = posts.filter((p) => p._id !== post._id && p.clientRequestId !== post.clientRequestId);
  return [post, ...rest].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
}

export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'loaded':
      // Bài tới trước khi GET trả về (Pusher hoặc bài mình vừa đăng) không được bị ghi đè.
      return { status: 'ready', posts: state.posts.reduce(merge, action.posts) };
    case 'failed':
      return { ...state, status: 'error', error: action.error };
    case 'upsert':
      return { ...state, posts: merge(state.posts, action.post) };
    case 'remove':
      return { ...state, posts: state.posts.filter((p) => p._id !== action.id) };
  }
}

const FeedStateContext = createContext<FeedState | null>(null);
const FeedDispatchContext = createContext<Dispatch<FeedAction> | null>(null);

export function FeedProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(feedReducer, { status: 'loading', posts: [] });

  useEffect(() => {
    let off: (() => void) | null = null;
    let cancelled = false;
    const upsert = (data: unknown) => {
      const parsed = PostSchema.safeParse(data);
      if (parsed.success) dispatch({ type: 'upsert', post: parsed.data });
    };
    void subscribe('posts', {
      inserted: upsert,
      updated: upsert,
      deleted: (data) => {
        const parsed = PostRefSchema.safeParse(data);
        if (parsed.success) dispatch({ type: 'remove', id: parsed.data._id });
      },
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
