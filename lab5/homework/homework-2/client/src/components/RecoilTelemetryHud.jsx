import { useMemo } from 'react';
import { calcZoneDelta, getBadgeState } from '../lib/telemetry.js';

export function RecoilTelemetryHud({ telemetry, zone }) {
  const { fps, verticalRecoilDeg, syncOffsetMs } = telemetry;

  // Giá trị suy ra — tính ngay khi render, không cần useState/useEffect
  const regionalVariance = useMemo(
    () => calcZoneDelta(verticalRecoilDeg, zone),
    [verticalRecoilDeg, zone]
  );
  const badgeState = getBadgeState(fps);

  return (
    <div className="hud-overlay" aria-label="Telemetry của clip">
      <span className={`hud-badge hud-badge--${badgeState.toLowerCase()}`}>{badgeState}</span>
      <dl className="hud-metrics">
        <div><dt>fps</dt><dd>{fps.toFixed(1)}</dd></div>
        <div><dt>verticalRecoilDeg</dt><dd>{verticalRecoilDeg.toFixed(1)}°</dd></div>
        <div><dt>syncOffset</dt><dd>{syncOffsetMs} ms</dd></div>
        <div>
          <dt>Δ {zone}</dt>
          <dd>{regionalVariance > 0 ? '+' : ''}{regionalVariance}°</dd>
        </div>
      </dl>
    </div>
  );
}
