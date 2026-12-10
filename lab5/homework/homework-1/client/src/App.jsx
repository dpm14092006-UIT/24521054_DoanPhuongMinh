import { useEffect } from 'react';
import { useAppDispatch, useAppState } from './context/AppProvider.jsx';
import { fetchReels } from './api/reels.js';
import { ReelCard } from './components/ReelCard.jsx';

export default function App() {
  const { reels, status, error } = useAppState();
  const dispatch = useAppDispatch();

  // Tải dữ liệu 1 lần, có AbortController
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

  return (
    <main className="reels-feed">
      {status === 'loading' && <p className="feed-message">Đang tải clip…</p>}
      {status === 'error' && <p className="feed-message" role="alert">{error}</p>}
      {reels.map((reel) => (
        <ReelCard key={reel._id} reel={reel} />
      ))}
    </main>
  );
}
