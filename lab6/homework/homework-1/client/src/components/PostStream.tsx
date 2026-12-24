import type { FeedItem } from '../types/post';
import { EvidencePostCard } from './EvidencePostCard';

interface PostStreamProps {
  items: FeedItem[];
  status: 'loading' | 'ready' | 'error';
  error: string | null;
  viewerUid: string | null;
  onVerify: (postId: string, verified: boolean) => Promise<void>;
}

export function PostStream({ items, status, error, viewerUid, onVerify }: PostStreamProps) {
  return (
    <section aria-labelledby="feed-heading" className="feed">
      <h2 id="feed-heading">Evidence feed</h2>
      {status === 'loading' && <p role="status">Loading evidence…</p>}
      {status === 'error' && <p role="alert">{error ?? 'Could not load the feed.'}</p>}
      {status === 'ready' && items.length === 0 && <p>No evidence posted yet.</p>}
      <ul className="feed__list">
        {/* Stable server _id keys: no index keys, no remount when a post is inserted at the top. */}
        {items.map((post) => (
          <li key={post._id}>
            <EvidencePostCard post={post} viewerUid={viewerUid} onVerify={onVerify} />
          </li>
        ))}
      </ul>
    </section>
  );
}
