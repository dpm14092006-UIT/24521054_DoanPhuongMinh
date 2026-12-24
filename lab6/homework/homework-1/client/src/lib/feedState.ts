import { isPending, type FeedItem, type PendingPost, type Post, type VerifyEvent } from '../types/post';

export type FeedAction =
  | { type: 'loaded'; posts: Post[] }
  | { type: 'inserted'; post: Post }
  | { type: 'optimistic'; post: PendingPost }
  | { type: 'progress'; tempId: string; progress: number }
  | { type: 'confirmed'; tempId: string; post: Post }
  | { type: 'failed'; tempId: string }
  | { type: 'verified'; event: VerifyEvent }
  | { type: 'verifiedByMe'; post: Post };

export interface FeedState {
  items: FeedItem[];
}

export const initialFeed: FeedState = { items: [] };

const byNewest = (a: FeedItem, b: FeedItem) => b.createdAt.localeCompare(a.createdAt);

// Pure reducer. Every insert path checks the stable _id first, so a Pusher event and the
// HTTP response for the same post can arrive in any order without a duplicate card.
export function feedReducer(state: FeedState, action: FeedAction): FeedState {
  switch (action.type) {
    case 'loaded': {
      // Keep optimistic cards and realtime posts that arrived while the first GET was in flight.
      const known = new Set(action.posts.map((p) => p._id));
      const extra = state.items.filter((i) => !known.has(i._id));
      return { items: [...extra, ...action.posts].sort(byNewest) };
    }
    case 'inserted':
      if (state.items.some((p) => p._id === action.post._id)) return state;
      return { items: [action.post, ...state.items] };
    case 'optimistic':
      return { items: [action.post, ...state.items] };
    case 'progress':
      return {
        items: state.items.map((i) => (i._id === action.tempId && isPending(i) ? { ...i, progress: action.progress } : i)),
      };
    case 'confirmed': {
      const alreadyThere = state.items.some((p) => p._id === action.post._id);
      if (alreadyThere) {
        // The Pusher delta won the race: drop the temp card, keep the server copy (and our viewer flags).
        return {
          items: state.items
            .filter((i) => i._id !== action.tempId)
            .map((i) => (i._id === action.post._id ? { ...i, verifiedByMe: action.post.verifiedByMe } : i)),
        };
      }
      return { items: state.items.map((i) => (i._id === action.tempId ? action.post : i)) };
    }
    case 'failed':
      return { items: state.items.filter((i) => i._id !== action.tempId) };
    case 'verified':
      return {
        items: state.items.map((i) => (i._id === action.event._id ? { ...i, verifyCount: action.event.verifyCount } : i)),
      };
    case 'verifiedByMe':
      return { items: state.items.map((i) => (i._id === action.post._id ? action.post : i)) };
  }
}
