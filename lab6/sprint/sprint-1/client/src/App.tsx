import { StoriesStrip } from './components/StoriesStrip';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { usePusherDelta } from './hooks/usePusherDelta';

const demoStories = [
  { _id: 's1', playerName: 'Himass', thumbnailUrl: 'https://picsum.photos/64?1', note: '' },
  { _id: 's2', playerName: 'TanVuu', thumbnailUrl: 'https://picsum.photos/64?2', note: '' },
];

export default function App() {
  const { posts } = usePusherDelta([]);
  return (
    <main>
      <h1>#JusticeForHimassTanVuu</h1>
      <StoriesStrip stories={demoStories} />
      <EvidenceUploadForm />
      <PostStream posts={posts} />
    </main>
  );
}
