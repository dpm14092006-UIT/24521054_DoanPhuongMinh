import type { Post } from '../types/post';

export function Feed({ posts }: { posts: Post[] }) {
  return (
    <section aria-label="Bảng tin">
      {posts.map(post => (
        <article key={post._id}>
          <h3>{post.username}</h3>
          <img src={post.mediaUrl} alt={post.caption} />
          <p>{post.caption}</p>
          <button type="button" aria-label="Thích bài viết">♡</button>
        </article>
      ))}
    </section>
  );
}
