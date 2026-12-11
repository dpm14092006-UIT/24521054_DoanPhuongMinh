import { useState } from 'react';
import type { Post } from '../types/post';

function PostCard({ post }: { post: Post }) {
  const [liked, setLiked] = useState(false);
  const [verified, setVerified] = useState(false);

  return (
    <article>
      <header><strong>{post.username}</strong></header>
      <img src={post.mediaUrl} alt={post.caption} style={{ maxWidth: '100%' }} />
      <p>{post.caption}</p>
      <button type="button" aria-pressed={liked}
        aria-label={liked ? 'Bỏ thích' : 'Thích'} onClick={() => setLiked(v => !v)}>
        {liked ? '♥' : '♡'} Like
      </button>
      <button type="button" aria-pressed={verified}
        aria-label={verified ? 'Bỏ xác minh' : 'Xác minh bằng chứng'} onClick={() => setVerified(v => !v)}>
        ✔ Verify
      </button>
      <button type="button" aria-label="Chia sẻ bài viết"
        onClick={() => navigator.clipboard.writeText(post.mediaUrl)}>
        ↗ Share
      </button>
    </article>
  );
}

export function PostStream({ posts }: { posts: Post[] }) {
  if (posts.length === 0) return <p>Chưa có bằng chứng nào.</p>;
  return (
    <section aria-label="Bảng tin bằng chứng">
      {posts.map(p => <PostCard key={p._id} post={p} />)}
    </section>
  );
}
