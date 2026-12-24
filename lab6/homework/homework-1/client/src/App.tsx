import { useCallback } from 'react';
import { AuthPanel } from './components/AuthPanel';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { PostStream } from './components/PostStream';
import { StoriesCarousel } from './components/StoriesCarousel';
import { useAuth } from './hooks/useAuth';
import { useSocialFeed } from './hooks/useSocialFeed';
import { useStories } from './hooks/useStories';
import { useServices } from './lib/servicesContext';

export default function App() {
  const { api } = useServices();
  const { user, ready } = useAuth();
  const feed = useSocialFeed(user?.uid ?? null);
  const stories = useStories();
  const { dispatch } = feed;

  const onVerify = useCallback(
    async (postId: string, verified: boolean) => {
      const post = await api.verifyPost(postId, verified);
      dispatch({ type: 'verifiedByMe', post });
    },
    [api, dispatch],
  );

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <h1>#JusticeForHimassTanVuu</h1>
        <AuthPanel user={user} ready={ready} />
      </header>
      <main id="main">
        <StoriesCarousel stories={stories.stories} failed={stories.failed} />
        {user && <EvidenceUploadForm viewer={user} dispatchFeed={dispatch} onStoryCreated={stories.add} />}
        <PostStream items={feed.items} status={feed.status} error={feed.error} viewerUid={user?.uid ?? null} onVerify={onVerify} />
      </main>
    </>
  );
}
