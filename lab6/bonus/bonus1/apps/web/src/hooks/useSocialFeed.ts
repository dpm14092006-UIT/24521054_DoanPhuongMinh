import Pusher from 'pusher-js';
import { useCallback, useEffect, useState } from 'react';
import { fetchPosts } from '../lib/api';
import { type FeedPost, PostSchema, mergePost } from '../types/post';

export function useSocialFeed() {
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [error, setError] = useState('');

  // 1. Tải 20 bài mới nhất đúng một lần khi mở trang
  useEffect(() => {
    const controller = new AbortController();
    fetchPosts(controller.signal)
      .then((loaded) => setPosts((prev) => [...prev, ...loaded.filter((p) => !prev.some((x) => x._id === p._id))]))
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(`Không tải được bảng tin: ${e.message}`);
      });
    return () => controller.abort();
  }, []);

  // 2. Nghe Pusher: có bài mới thì chỉ chèn đúng bài đó
  useEffect(() => {
    const key = import.meta.env.VITE_PUSHER_KEY;
    if (!key) return;
    const pusher = new Pusher(key, { cluster: import.meta.env.VITE_PUSHER_CLUSTER });
    const channel = pusher.subscribe('posts');
    channel.bind('inserted', (raw: unknown) => {
      const parsed = PostSchema.safeParse(raw);
      if (parsed.success) setPosts((prev) => mergePost(prev, parsed.data));
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe('posts');
      pusher.disconnect();
    };
  }, []);

  const upsert = useCallback((post: FeedPost) => setPosts((prev) => mergePost(prev, post)), []);
  const rollback = useCallback(
    (clientRequestId: string) => setPosts((prev) => prev.filter((p) => !(p.pending && p.clientRequestId === clientRequestId))),
    [],
  );
  return { posts, error, upsert, rollback };
}
