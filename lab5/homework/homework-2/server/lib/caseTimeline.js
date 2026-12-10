// Mốc chính thức của vụ việc (theo báo chí). Chỉ có NGÀY, báo không nêu giờ.
export const CASE_EVENTS = [
  { date: '2026-08-19', event: 'PUBG Asia Stars 2026 khởi tranh' },
  { date: '2026-09-21', event: 'KRAFTON xin lỗi, xác nhận mở thủ tục kỷ luật' },
  { date: '2026-09-23', event: 'KRAFTON cấm vĩnh viễn Himass và TanVuu' },
];

export const BAN_DATE = '2026-09-23';

const DAY_MS = 24 * 60 * 60 * 1000;

// So sánh thời điểm quay clip với ngày công bố án cấm
export function compareWithBan(recordedAt) {
  const ban = new Date(`${BAN_DATE}T00:00:00+07:00`);
  const daysBeforeBan = Math.floor((ban - new Date(recordedAt)) / DAY_MS);
  return {
    banDate: BAN_DATE,
    daysBeforeBan,
    recordedBeforeBan: daysBeforeBan > 0,
  };
}
