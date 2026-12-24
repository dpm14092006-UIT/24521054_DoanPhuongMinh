import { AiCaptionHelper } from './components/AiCaptionHelper';
import { InpStreamLab } from './components/InpStreamLab';
import * as Sentry from '@sentry/react';
import { type User, onAuthStateChanged } from 'firebase/auth';
import { useEffect, useOptimistic, useState } from 'react';
import { EvidencePostCard } from './components/EvidencePostCard';
import { EvidenceUploadForm } from './components/EvidenceUploadForm';
import { type StoryProps, StoriesStrip } from './components/StoriesStrip';
import { StreakTracker } from './components/StreakTracker';
import { useOfflineQueue } from './hooks/useOfflineQueue';
import { useSocialFeed } from './hooks/useSocialFeed';
import { auth, login, logout } from './lib/firebase';
import { addOptimisticPost } from './types/post';

// Nội dung mẫu: thay bằng thông tin bạn đã kiểm chứng.
const INCIDENTS: StoryProps[] = [
  { id: 's1', title: 'Mốc 1', text: 'Tóm tắt diễn biến, kèm nguồn.' },
  { id: 's2', title: 'Mốc 2', text: 'Ảnh hoặc video đối chiếu.' },
  { id: 's3', title: 'Mốc 3', text: 'Phản hồi từ các bên liên quan.' },
];

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState('');
  const { posts, error, upsert } = useSocialFeed();
  const [shownPosts, addOptimistic] = useOptimistic(posts, addOptimisticPost);
  const queue = useOfflineQueue(user, upsert);
  const queuedIds = new Set(queue.queued.map((p) => p.clientRequestId));
  const feedPosts = shownPosts.filter((p) => !queuedIds.has(p.clientRequestId));

  // Mảng [] = chỉ đăng ký một lần, không đăng ký lại mỗi lần gõ phím
  useEffect(() => (auth ? onAuthStateChanged(auth, setUser) : undefined), []);

  async function handleAuth() {
    setAuthError('');
    try {
      await (user ? logout() : login());
    } catch (e) {
      setAuthError(e instanceof Error ? e.message : 'Đăng nhập thất bại');
    }
  }

  return (
    <Sentry.ErrorBoundary fallback={<p role="alert">Trang gặp lỗi, hãy tải lại.</p>}>
      <header className="topbar">
        <h1>#JusticeForHimassTanVuu</h1>
        <button type="button" onClick={handleAuth}>{user ? `Đăng xuất (${user.displayName})` : 'Đăng nhập Google'}</button>
      </header>
      <main>
        {authError && <p role="alert" className="error">{authError}</p>}
        <StoriesStrip heading="Diễn biến sự việc" stories={INCIDENTS} />
        <EvidenceUploadForm user={user} addOptimistic={addOptimistic} upsert={upsert} enqueue={queue.enqueue} />
        <AiCaptionHelper user={user} />
        {new URLSearchParams(location.search).has('inp-lab') && <InpStreamLab />}
        <section aria-label="Bảng tin">
          <h2>Bảng tin</h2>
          {error && <p role="alert" className="error">{error}</p>}
          {!error && feedPosts.length + queue.queued.length === 0 && <p>Chưa có bài nào.</p>}
          {queue.queued.map((post) => (
            <EvidencePostCard
              key={post.clientRequestId}
              post={post}
              onRetry={queue.flush}
              onDiscard={() => queue.discard(post.clientRequestId)}
            />
          ))}
          {feedPosts.map((post) => <EvidencePostCard key={post.clientRequestId} post={post} />)}
        </section>
        <StreakTracker />
      </main>
    </Sentry.ErrorBoundary>
  );
}
