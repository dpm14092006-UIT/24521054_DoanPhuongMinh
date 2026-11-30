import { useEffect, useState } from 'react';
import { AirdropCard } from './components/AirdropCard.jsx';
import { Leaderboard } from './components/Leaderboard.jsx';
import { VirtualKillFeed } from './components/VirtualKillFeed.jsx';
import { MOCK_KILL_EVENTS } from './data/mockKillEvents.js';
import { MOCK_STANDINGS } from './data/mockStandings.js';
import { useOptimisticClaim } from './hooks/useOptimisticClaim.js';
import { fetchArenaSnapshot } from './services/pubgApi.js';
import './arena.css';

export function KraftonPubgVnArena() {
  const [drops, setDrops] = useState([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const { claim, claimStates } = useOptimisticClaim(drops, setDrops);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setLoading(true);
    setLoadError('');
    fetchArenaSnapshot({ signal: controller.signal })
      .then((snapshot) => {
        if (!active) return;
        setDrops(snapshot.drops);
        setServerOffsetMs(snapshot.serverOffsetMs);
        setLoading(false);
      })
      .catch((error) => {
        if (!active || error.name === 'AbortError') return;
        setLoadError(error.message || 'Không tải được dữ liệu airdrop.');
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reloadKey]);

  return (
    <section className="pvs-arena" id="hw3" aria-label="KRAFTON PUBG Vietnam Arena">
      <div className="pvs-topline" aria-hidden="true"><span /><span /><span /></div>
      <header className="pvs-header">
        <a className="pvs-brand" href="#pvs-home" aria-label="PVS Arena, đầu trang">
          <span className="pvs-brand-mark">P</span>
          <span className="pvs-brand-copy"><strong>PVS <i>/</i> ARENA</strong><small>VIETNAM SERIES · SEASON FINALS</small></span>
        </a>
        <nav className="pvs-nav" aria-label="Điều hướng PVS Arena">
          <a href="#pvs-drops">Airdrop</a>
          <a href="#pvs-leaderboard">Leaderboard</a>
          <a href="#pvs-kill-feed">Kill feed</a>
        </nav>
        <span className="pvs-simulation-badge"><span aria-hidden="true" /> SIMULATION</span>
      </header>

      <section className="pvs-hero" id="pvs-home" aria-labelledby="pvs-title">
        <div className="pvs-hero-copy">
          <p className="pvs-overline">KRAFTON × PUBG VIETNAM · HW 3</p>
          <h1 id="pvs-title">DROP IN.<br /><em>TAKE THE WIN.</em></h1>
          <p className="pvs-hero-description">Vé PVS Finals và G-Coin Contraband Crate đang chờ. Theo dõi airdrop, kiểm tra bảng điểm và xem diễn biến trận đấu.</p>
          <a className="pvs-button pvs-button--outline" href="#pvs-drops">Khám phá airdrop <span aria-hidden="true">↓</span></a>
        </div>
        <aside className="pvs-hero-aside" aria-label="Thông tin mô phỏng">
          <span className="pvs-radar" aria-hidden="true"><i /><i /><i /><b>DROP<br />ZONE</b></span>
          <p><strong>ERANGEL</strong><span>VIETNAM · MATCH CENTER</span></p>
          <span className="pvs-hero-index">01 <i>/</i> 04</span>
        </aside>
        <div className="pvs-hero-grid" aria-hidden="true" />
      </section>

      <section className="pvs-content-section" id="pvs-drops" aria-labelledby="pvs-drops-title">
        <header className="pvs-section-heading">
          <div>
            <p className="pvs-overline">AIRDROP ARENA · LIMITED STOCK</p>
            <h2 id="pvs-drops-title">Chọn điểm thả</h2>
          </div>
          <p className="pvs-section-note">Thời gian được đồng bộ với server demo.<br />Claim cập nhật tồn kho ngay trên giao diện.</p>
        </header>

        {loading && (
          <p className="pvs-load-state" role="status" aria-live="polite">Đang đồng bộ tọa độ airdrop…</p>
        )}
        {loadError && (
          <div className="pvs-load-error" role="alert">
            <p>{loadError}</p>
            <button className="pvs-button pvs-button--outline" type="button" onClick={() => setReloadKey((key) => key + 1)}>Thử tải lại</button>
          </div>
        )}
        {!loading && !loadError && (
          <div className="pvs-drop-grid">
            {drops.map((drop) => (
              <AirdropCard
                key={drop.id}
                drop={drop}
                serverOffsetMs={serverOffsetMs}
                claimState={claimStates[drop.id]}
                onClaim={claim}
              />
            ))}
          </div>
        )}
      </section>

      <div className="pvs-data-grid">
        <Leaderboard standings={MOCK_STANDINGS} />
        <VirtualKillFeed events={MOCK_KILL_EVENTS} />
      </div>

      <footer className="pvs-footer">
        <a className="pvs-brand pvs-brand--footer" href="#pvs-home" aria-label="Trở lại đầu trang PVS Arena">
          <span className="pvs-brand-mark">P</span>
          <span className="pvs-brand-copy"><strong>PVS <i>/</i> ARENA</strong><small>VIETNAM SERIES</small></span>
        </a>
        <p>Dữ liệu mô phỏng phục vụ học tập. Không phải nền tảng chính thức, vé thật hay feed trực tiếp từ KRAFTON.</p>
        <a href="#pvs-home">Lên đầu trang ↑</a>
      </footer>
    </section>
  );
}

export default KraftonPubgVnArena;
