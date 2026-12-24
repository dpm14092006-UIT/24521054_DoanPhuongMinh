import { useEffect, useState } from 'react';
import { type Club, ClubSchema, losingStreak, standing } from '../lib/streak';
import { StoriesStrip } from './StoriesStrip';

const REFRESH_MS = 30_000;

export function StreakTracker() {
  const [club, setClub] = useState<Club | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const res = await fetch('/mandan.json', { signal: controller.signal, cache: 'no-store' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setClub(ClubSchema.parse(await res.json()));
        setError('');
      } catch {
        if (!controller.signal.aborted) setError('Không tải được dữ liệu trận đấu');
      }
    }
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      clearInterval(timer);
      controller.abort();
    };
  }, []);

  if (error) return <p role="alert" className="error">{error}</p>;
  if (!club) return <p className="tracker-loading">Đang tải…</p>;
  const pos = standing(club);
  return (
    <>
      <section className="card" aria-label="Theo dõi Man Dan FC">
        <h2>{club.team}: theo dõi khủng hoảng</h2>
        <dl className="stats">
          <div><dt>Chuỗi thua liên tiếp</dt><dd data-testid="streak">{losingStreak(club.matches)}</dd></div>
          <div><dt>Hạng</dt><dd data-testid="rank">{pos.rank}/{pos.total}</dd></div>
          <div><dt>Điểm cách vùng an toàn</dt><dd data-testid="gap">{pos.pointsToSafety}</dd></div>
        </dl>
        {pos.isSecondFromBottom && <p className="badge">Đang đứng áp chót bảng</p>}
      </section>
      <StoriesStrip heading="Phản ứng sau trận" stories={club.reactions} />
    </>
  );
}
