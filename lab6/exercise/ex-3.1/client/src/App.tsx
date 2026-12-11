import { Feed } from './components/Feed';
import { SignUpDialog } from './components/SignUpDialog';
import { useSocialFeed } from './hooks/useSocialFeed';

export default function App() {
  const { posts } = useSocialFeed([]);
  return (
    <main>
      <h1>Lab 6 - Feed</h1>
      <SignUpDialog />
      <Feed posts={posts} />
    </main>
  );
}
