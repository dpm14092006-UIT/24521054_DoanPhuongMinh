import { useEffect } from 'react';
import { StoriesStrip } from './components/StoriesStrip';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { SignUpDialog } from './components/SignUpDialog';
import { usePusherDelta } from './hooks/usePusherDelta';
import { PostSchema } from './types/post';
import { z } from 'zod';

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:9000';

const demoStories = [
  { _id: 's1', playerName: 'Himass', thumbnailUrl: 'https://picsum.photos/64?1', note: '' },
  { _id: 's2', playerName: 'TanVuu', thumbnailUrl: 'https://picsum.photos/64?2', note: '' },
];

export default function App() {
  const { posts, setPosts } = usePusherDelta([]);

  useEffect(() => {
    fetch(`${API}/api/v2/posts`)
      .then(r => (r.ok ? r.json() : []))
      .then(data => {
        const parsed = z.array(PostSchema).safeParse(data);
        if (parsed.success)
          setPosts(prev => [...prev, ...parsed.data.filter(d => !prev.some(p => p._id === d._id))]);
      })
      .catch(() => {}); // server tắt: feed rỗng, không crash
  }, [setPosts]);

  return (
    <main>
      <h1>#JusticeForHimassTanVuu</h1>
      <SignUpDialog />
      <StoriesStrip stories={demoStories} />
      <EvidenceUploadForm />
      <PostStream posts={posts} />
    </main>
  );
}
