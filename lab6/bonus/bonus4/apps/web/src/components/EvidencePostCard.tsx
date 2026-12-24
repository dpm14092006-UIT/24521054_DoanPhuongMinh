import { useState } from 'react';
import type { FeedPost } from '../types/post';

interface Props {
  post: FeedPost;
  onRetry?: () => void;
  onDiscard?: () => void;
}

export function EvidencePostCard({ post, onRetry, onDiscard }: Props) {
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);
  const [shared, setShared] = useState('');

  async function share() {
    try {
      await navigator.clipboard.writeText(post.mediaUrl);
      setShared('Đã chép liên kết');
    } catch {
      setShared('Trình duyệt không cho chép liên kết');
    }
  }

  return (
    <article className="card" aria-busy={post.pending ?? false}>
      <header>
        <h3>{post.username}</h3>
        <time dateTime={post.createdAt}>{new Date(post.createdAt).toLocaleString('vi-VN')}</time>
      </header>
      {post.pending && <p className="badge">Đang gửi…</p>}
      {post.moderation === 'verify' && <p className="badge">Kiểm duyệt viên đã xác minh</p>}
      {post.queued && (
        <div className="actions">
          <p className="badge">Pending Sync</p>
          {post.queueError && <p role="alert" className="error">Không gửi được: {post.queueError}</p>}
          <button type="button" onClick={onRetry}>Gửi lại</button>
          <button type="button" onClick={onDiscard}>Bỏ bài</button>
        </div>
      )}
      <img src={post.mediaUrl} alt={`Ảnh minh chứng: ${post.caption}`} loading="lazy" width={600} height={338} />
      <p>{post.caption}</p>
      <div className="actions">
        <button type="button" aria-pressed={liked} aria-label={`Thích – bài của ${post.username}`} onClick={() => setLiked(!liked)}>
          {liked ? '♥' : '♡'} Thích
        </button>
        <button type="button" aria-pressed={verified} aria-label={`${verified ? 'Đã xác minh' : 'Xác minh'} – bài của ${post.username}`} onClick={() => setVerified(!verified)}>
          {verified ? '✔ Đã xác minh' : 'Xác minh'}
        </button>
        <button type="button" aria-label={`Chia sẻ – bài của ${post.username}`} onClick={share}>Chia sẻ</button>
        <span role="status">{shared}</span>
      </div>
    </article>
  );
}
