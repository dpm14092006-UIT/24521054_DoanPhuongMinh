import { useAppDispatch, useAppState } from '../context/AppProvider.jsx';

const PLAYERS = ['ALL', 'Himass', 'TanVuu'];

export function FilterBar({ stages }) {
  const { filterPlayer, filterStage } = useAppState();
  const dispatch = useAppDispatch();

  return (
    <div className="filter-bar" role="group" aria-label="Lọc clip">
      {PLAYERS.map((p) => (
        <button
          key={p}
          type="button"
          className="chip"
          aria-pressed={filterPlayer === p}
          onClick={() => dispatch({ type: 'SET_PLAYER', payload: p })}
        >
          {p === 'ALL' ? 'Tất cả' : `#${p}`}
        </button>
      ))}

      <label className="stage-select">
        <span className="visually-hidden">Vòng đấu</span>
        <select
          value={filterStage}
          onChange={(e) => dispatch({ type: 'SET_STAGE', payload: e.target.value })}
        >
          <option value="ALL">Mọi vòng đấu</option>
          {stages.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </label>
    </div>
  );
}
