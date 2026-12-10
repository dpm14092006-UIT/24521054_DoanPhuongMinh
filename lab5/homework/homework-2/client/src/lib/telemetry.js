// Độ giật dọc chuẩn (độ) theo từng cụm server — số liệu MÔ PHỎNG để demo
const ZONE_BASELINE_DEG = { AS: 14.0, KR: 13.6, SEA: 14.4 };

// Chênh lệch giữa độ giật đo được và mức chuẩn của server (slide 30: calcZoneDelta)
export function calcZoneDelta(verticalRecoilDeg, zone) {
  const baseline = ZONE_BASELINE_DEG[zone] ?? ZONE_BASELINE_DEG.AS;
  return Math.round((verticalRecoilDeg - baseline) * 10) / 10;
}

// Nhãn trạng thái theo slide 30: NOMINAL >= 59.4, MARGINAL >= 55, còn lại DESYNC
export function getBadgeState(fps) {
  if (fps >= 59.4) return 'NOMINAL';
  if (fps >= 55) return 'MARGINAL';
  return 'DESYNC';
}
