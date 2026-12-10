import { useMemo, useState } from 'react';

const sorters = {
  total: (squad) => squad.placementPts + squad.killPts,
  wwcd: (squad) => squad.wwcdCount,
  placement: (squad) => squad.placementPts,
  kills: (squad) => squad.killPts,
};

export function Leaderboard({ standings }) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState('total');

  const visibleStandings = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('vi');
    return standings
      .filter((squad) => squad.squadName.toLocaleLowerCase('vi').includes(normalizedQuery))
      .toSorted((left, right) =>
        sorters[sortBy](right) - sorters[sortBy](left)
        || right.wwcdCount - left.wwcdCount
        || right.killPts - left.killPts,
      );
  }, [query, sortBy, standings]);

  return (
    <section className="pvs-panel pvs-leaderboard" id="pvs-leaderboard" aria-labelledby="pvs-leaderboard-title">
      <header className="pvs-section-heading">
        <div>
          <p className="pvs-overline">PVS FINALS · STANDINGS</p>
          <h2 id="pvs-leaderboard-title">Bảng xếp hạng</h2>
        </div>
        <span className="pvs-live-tag"><span aria-hidden="true" /> BẢNG ĐIỂM MÔ PHỎNG</span>
      </header>

      <form className="pvs-table-controls" onSubmit={(event) => event.preventDefault()}>
        <label>
          <span className="pvs-visually-hidden">Tìm đội tuyển</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Tìm đội tuyển…"
          />
        </label>
        <label>
          <span className="pvs-visually-hidden">Sắp xếp bảng điểm</span>
          <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
            <option value="total">Tổng điểm</option>
            <option value="wwcd">WWCD</option>
            <option value="placement">Placement points</option>
            <option value="kills">Kill points</option>
          </select>
        </label>
      </form>

      <div className="pvs-table-scroll" role="region" aria-label="Bảng xếp hạng đội tuyển" tabIndex="0">
        <table className="pvs-standing-table">
          <thead>
            <tr>
              <th scope="col">Hạng</th>
              <th scope="col">Đội tuyển</th>
              <th scope="col">WWCD</th>
              <th scope="col">Placement</th>
              <th scope="col">Kill</th>
              <th scope="col">Tổng</th>
            </tr>
          </thead>
          <tbody>
            {visibleStandings.map((squad, index) => (
              <tr key={squad.squadId}>
                <td><span className={`pvs-rank pvs-rank--${index + 1}`}>{String(index + 1).padStart(2, '0')}</span></td>
                <th scope="row">
                  <span className={`pvs-squad-mark pvs-squad-mark--${squad.squadId}`}>{squad.squadId.toUpperCase()}</span>
                  {squad.squadName}
                </th>
                <td>{squad.wwcdCount}</td>
                <td>{squad.placementPts}</td>
                <td>{squad.killPts}</td>
                <td className="pvs-total-points">{squad.placementPts + squad.killPts}</td>
              </tr>
            ))}
            {visibleStandings.length === 0 && (
              <tr><td colSpan="6" className="pvs-empty">Không tìm thấy đội tuyển phù hợp.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <p className="pvs-table-caption">Tổng điểm = Placement points + Kill points. Số liệu phục vụ bài tập, không phải bảng điểm chính thức.</p>
    </section>
  );
}
