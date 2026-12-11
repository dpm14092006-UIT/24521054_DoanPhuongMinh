import { useEffect, useMemo } from 'react';
import { useAppDispatch, useAppState } from './context/AppProvider.jsx';
import { fetchReels } from './api/reels.js';
import { FilterBar } from './components/FilterBar.jsx';
import { ReelCard } from './components/ReelCard.jsx';
import { useWebMcpTools } from './hooks/useWebMcpTools.js';
import { AuthButton } from './components/AuthButton.jsx';
import { ChatWorkspace } from './components/chat/ChatWorkspace.jsx';

export default function App() {
  const { reels, status, error, filterPlayer, filterStage, notice, view } = useAppState();
  const dispatch = useAppDispatch();
  useWebMcpTools(); // HW2: mở 3 tool cho AI agent của trình duyệt

  // Tải dữ liệu 1 lần. AbortController huỷ request nếu App bị gỡ giữa chừng
  useEffect(() => {
    const controller = new AbortController();
    dispatch({ type: 'FETCH_START' });
    fetchReels(controller.signal)
      .then((data) => dispatch({ type: 'FETCH_SUCCESS', payload: data }))
      .catch((err) => {
        if (err.name !== 'AbortError') dispatch({ type: 'FETCH_ERROR', payload: err.message });
      });
    return () => controller.abort();
  }, [dispatch]);

  // Tự ẩn thông báo sau 3 giây
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => dispatch({ type: 'CLEAR_NOTICE' }), 3000);
    return () => clearTimeout(t);
  }, [notice, dispatch]);

  // DERIVED STATE: tính ngay khi render.
  // KHÔNG lưu kết quả lọc vào useState, KHÔNG dùng useEffect thứ hai để lọc.
  const stages = useMemo(() => [...new Set(reels.map((r) => r.stage))], [reels]);
  const visibleReels = useMemo(
    () =>
      reels.filter(
        (r) =>
          (filterPlayer === 'ALL' || r.player === filterPlayer) &&
          (filterStage === 'ALL' || r.stage === filterStage)
      ),
    [reels, filterPlayer, filterStage]
  );

  const isChat = view === 'chat';

  return (
    <div className={isChat ? 'app-shell app-shell--chat' : 'app-shell'}>
      <header className="app-header">
        <div className="header-row">
          <h1 className="app-title">#JusticeForHimassTanVuu</h1>
          <AuthButton />
        </div>
        <nav className="view-nav" aria-label="Chọn màn hình">
          <button
            type="button"
            className="chip"
            aria-pressed={!isChat}
            onClick={() => dispatch({ type: 'SET_VIEW', payload: 'reels' })}
          >
            🎬 Reels
          </button>
          <button
            type="button"
            className="chip"
            aria-pressed={isChat}
            onClick={() => dispatch({ type: 'SET_VIEW', payload: 'chat' })}
          >
            💬 Chat
          </button>
        </nav>
        {!isChat && <FilterBar stages={stages} />}
      </header>

      {isChat ? (
        <main className="chat-page">
          <ChatWorkspace />
        </main>
      ) : (
        <main className="reels-feed">
          {status === 'loading' && <p className="feed-message">Đang tải clip…</p>}
          {status === 'error' && <p className="feed-message" role="alert">{error}</p>}
          {status === 'ready' && visibleReels.length === 0 && (
            <p className="feed-message">Không có clip nào khớp bộ lọc.</p>
          )}
          {visibleReels.map((reel) => (
            <ReelCard key={reel._id} reel={reel} />
          ))}
        </main>
      )}

      <div className="toast" role="status" aria-live="polite">
        {notice}
      </div>
    </div>
  );
}
