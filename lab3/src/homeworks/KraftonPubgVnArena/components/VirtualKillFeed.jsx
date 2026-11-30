import { useMemo, useState } from 'react';
import { MOCK_STANDINGS } from '../data/mockStandings.js';
import { formatFeedTime } from '../utils/format.js';

const ROW_HEIGHT = 58;
const VIEWPORT_HEIGHT = 420;
const OVERSCAN = 5;

export function VirtualKillFeed({ events }) {
  const [query, setQuery] = useState('');
  const [squadFilter, setSquadFilter] = useState('all');
  const [scrollTop, setScrollTop] = useState(0);

  const filteredEvents = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');
    return events.filter((event) => {
      const matchesSquad = squadFilter === 'all' || event.killerSquadId === squadFilter;
      const matchesQuery = !normalizedQuery || [
        event.killerName,
        event.victimName,
        event.weapon,
      ].some((value) => value.toLocaleLowerCase('vi').includes(normalizedQuery));
      return matchesSquad && matchesQuery;
    });
  }, [events, query, squadFilter]);

  const firstVisible = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const lastVisible = Math.min(
    filteredEvents.length,
    Math.ceil((scrollTop + VIEWPORT_HEIGHT) / ROW_HEIGHT) + OVERSCAN,
  );
  const visibleEvents = filteredEvents.slice(firstVisible, lastVisible);

  return (
    <section className="pvs-panel pvs-kill-feed" id="pvs-kill-feed" aria-labelledby="pvs-kill-feed-title">
      <header className="pvs-section-heading">
        <div>
          <p className="pvs-overline">MATCH LOG · 10,000 EVENTS</p>
          <h2 id="pvs-kill-feed-title">Kill feed</h2>
        </div>
        <span className="pvs-feed-count">{filteredEvents.length.toLocaleString('vi-VN')} sự kiện</span>
      </header>

      <form className="pvs-feed-controls" onSubmit={(event) => event.preventDefault()}>
        <label>
          <span className="pvs-visually-hidden">Lọc kill feed theo người chơi, nạn nhân hoặc vũ khí</span>
          <input
            type="search"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setScrollTop(0);
            }}
            placeholder="Tên người chơi, nạn nhân hoặc vũ khí…"
          />
        </label>
        <label>
          <span className="pvs-visually-hidden">Lọc kill feed theo đội tuyển</span>
          <select value={squadFilter} onChange={(event) => {
            setSquadFilter(event.target.value);
            setScrollTop(0);
          }}>
            <option value="all">Tất cả đội</option>
            {MOCK_STANDINGS.map((squad) => <option key={squad.squadId} value={squad.squadId}>{squad.squadName}</option>)}
          </select>
        </label>
      </form>

      <div
        className="pvs-feed-viewport"
        role="region"
        aria-label="Kill feed đã lọc; cuộn để xem các sự kiện"
        tabIndex="0"
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
      >
        {filteredEvents.length === 0 ? (
          <p className="pvs-empty pvs-feed-empty">Không có sự kiện phù hợp với bộ lọc.</p>
        ) : (
          <ol className="pvs-feed-track" style={{ height: `${filteredEvents.length * ROW_HEIGHT}px` }}>
            {visibleEvents.map((event, offset) => {
              const index = firstVisible + offset;
              return (
                <li
                  className="pvs-feed-row"
                  data-virtual-row
                  key={event.id}
                  style={{ top: `${index * ROW_HEIGHT}px`, height: `${ROW_HEIGHT}px` }}
                >
                  <time className="pvs-feed-time" dateTime={new Date(event.timestampMs).toISOString()}>
                    {formatFeedTime(event.timestampMs)}
                  </time>
                  <span className={`pvs-squad-mark pvs-squad-mark--${event.killerSquadId}`}>
                    {event.killerSquadId.toUpperCase()}
                  </span>
                  <span className="pvs-feed-action">
                    <strong>{event.killerName}</strong>
                    <span className="pvs-weapon">{event.weapon}</span>
                    <span>đã hạ</span>
                    <strong>{event.victimName}</strong>
                  </span>
                  <span className="pvs-feed-victim-squad">{event.victimSquadId.toUpperCase()}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
      <p className="pvs-table-caption">Đang render {visibleEvents.length} hàng hiển thị trong tổng số {filteredEvents.length.toLocaleString('vi-VN')} sự kiện mô phỏng.</p>
    </section>
  );
}
