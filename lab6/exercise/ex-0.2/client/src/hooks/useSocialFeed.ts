import { useEffect, useState } from 'react';
import Pusher from 'pusher-js';
import { type Post, PostSchema } from '../types/post';

export function useSocialFeed(initialPosts: Post[]) {
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  useEffect(() => {
    const pusher = new Pusher(import.meta.env.VITE_PUSHER_KEY, {
      cluster: import.meta.env.VITE_PUSHER_CLUSTER,
    });
    const channel = pusher.subscribe('posts');
    channel.bind('inserted', (raw: unknown) => {
      const parsed = PostSchema.safeParse(raw);
      if (!parsed.success) return;
      const doc = parsed.data;
      setPosts(prev => (prev.some(p => p._id === doc._id) ? prev : [doc, ...prev]));
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe('posts');
      pusher.disconnect();
    };
  }, []);

  return { posts };
}
