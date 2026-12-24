/**
 * Telemetry độ giật (recoil) MẪU cho HUD trên reel: không đo từ video thật.
 * Công thức cố định để cùng một thời điểm video luôn cho cùng một kết quả.
 */
export const FIRE_RATE = 10; // viên mỗi giây
export const MAGAZINE = 30;

export interface RecoilPoint {
  x: number; // lệch ngang (độ), dương = sang phải
  y: number; // nảy dọc (độ), dương = lên trên
}

/** Đường giật của một băng đạn: nảy dọc mạnh ở đầu rồi lắc ngang. */
export const RECOIL_PATTERN: readonly RecoilPoint[] = Array.from({ length: MAGAZINE }, (_, i) => ({
  x: Math.round(Math.sin(i / 3) * Math.max(0, i - 6) * 0.25 * 100) / 100,
  y: Math.round(9 * (1 - Math.exp(-i / 8)) * 100) / 100,
}));

/** Số viên đã bắn (1..30) tại thời điểm `seconds` của video; hết băng thì bắn lại. */
export function shotsAt(seconds: number): number {
  return (Math.floor(Math.max(0, seconds) * FIRE_RATE) % MAGAZINE) + 1;
}

/** Điểm của đường giật trong khung SVG 120×120, tâm ngắm ở giữa cạnh dưới. */
export function recoilPolyline(shots: number): string {
  return RECOIL_PATTERN.slice(0, shots)
    .map((p) => `${(60 + p.x * 9).toFixed(1)},${(108 - p.y * 10).toFixed(1)}`)
    .join(' ');
}
