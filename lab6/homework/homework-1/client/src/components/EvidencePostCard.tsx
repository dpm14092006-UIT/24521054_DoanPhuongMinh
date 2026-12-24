import { useId, useState } from 'react';
import { relativeTime } from '../lib/time';
import { isPending, type FeedItem } from '../types/post';

interface EvidencePostCardProps {
  post: FeedItem;
  viewerUid: string | null;
  onVerify: (postId: string, verified: boolean) => Promise<void>;
}

// WCAG 2.2 AA post card: semantic <article>, real <button> with aria-pressed, lazy image with alt text,
// machine-readable <time>, and a visible reason whenever the button is disabled.
export function EvidencePostCard({ post, viewerUid, onVerify }: EvidencePostCardProps) {
  const hintId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pending = isPending(post);
  const own = viewerUid !== null && post.authorUid === viewerUid;
  const hint = pending ? 'Uploading…' : !viewerUid ? 'Sign in to verify evidence.' : own ? 'You cannot verify your own evidence.' : null;

  const toggle = async () => {
    setBusy(true);
    setError(null);
    try {
      await onVerify(post._id, !post.verifiedByMe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update verification.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="evidence-card" aria-busy={pending || busy}>
      <header className="evidence-card__header">
        <h3>{post.username}</h3>
        <time dateTime={post.createdAt} title={new Date(post.createdAt).toLocaleString()}>
          {relativeTime(post.createdAt)}
        </time>
      </header>
      <img src={post.mediaUrl} alt={post.caption} loading="lazy" decoding="async" className="media-preview" width={640} height={480} />
      <p>{post.caption}</p>
      {pending && (
        <progress className="upload-progress" max={100} value={post.progress} aria-label={`Upload progress for ${post.caption}`}>
          {post.progress}%
        </progress>
      )}
      <footer className="evidence-card__footer">
        <button
          type="button"
          aria-pressed={post.verifiedByMe}
          onClick={toggle}
          disabled={busy || hint !== null}
          {...(hint ? { 'aria-describedby': hintId } : {})}
        >
          {post.verifiedByMe ? 'Evidence Verified' : 'Verify Evidence'}
        </button>
        <span className="verify-count">
          {post.verifyCount} {post.verifyCount === 1 ? 'verification' : 'verifications'}
        </span>
        {hint && (
          <span id={hintId} className="hint">
            {hint}
          </span>
        )}
      </footer>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </article>
  );
}
