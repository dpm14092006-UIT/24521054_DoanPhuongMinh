import { useEffect, useState } from 'react';
import Pusher from 'pusher-js';
import { type Post, PostSchema } from '../types/post';
import { mergePost } from '../lib/mergePost';

export function usePusherDelta(initialPosts: Post[] = []) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    const key = import.meta.env.VITE_PUSHER_KEY;
    if (!key) return; // chưa cấu hình Pusher: feed vẫn chạy, chỉ không realtime
    const pusher = new Pusher(key, { cluster: import.meta.env.VITE_PUSHER_CLUSTER });
    const channel = pusher.subscribe('posts');
    channel.bind('inserted', (raw: unknown) => {
      const parsed = PostSchema.safeParse(raw);
      if (parsed.success) setPosts(prev => mergePost(prev, parsed.data));
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe('posts');
      pusher.disconnect();
    };
  }, []);

  return { posts, setPosts };
}
