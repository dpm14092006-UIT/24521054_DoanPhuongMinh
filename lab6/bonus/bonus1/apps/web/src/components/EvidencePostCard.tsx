import { useState } from 'react';
import type { FeedPost } from '../types/post';

export function EvidencePostCard({ post }: { post: FeedPost }) {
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
