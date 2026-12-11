import 'dotenv/config';
import mongoose from 'mongoose';
import { EvidenceReel } from './models/EvidenceReel.js';
import { AppealSignature } from './models/AppealSignature.js';
import { AppealDraft } from './models/AppealDraft.js';

// Mốc thời gian thật của vụ việc (theo báo chí):
// 19/08/2026  PUBG Asia Stars 2026 khởi tranh (VietNamNet)
// 21/09/2026  KRAFTON xin lỗi, xác nhận mở thủ tục kỷ luật (Inven Global)
// 23/09/2026  KRAFTON cấm vĩnh viễn Himass và TanVuu (VietNamNet)
// Himass thi đấu cho Anyone's Legend, TanVuu cho The Expendables (esports.gg)
//
// LƯU Ý: videoUrl là video mẫu CC0 của MDN, số telemetry là số liệu MÔ PHỎNG,
// không phải số liệu thật của tuyển thủ.
const SAMPLE_A = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
const SAMPLE_B = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/friday.mp4';

const reels = [
  {
    title: 'Himass – Handcam POV, trận mở màn',
    player: 'Himass', stage: 'Asia Stars 2026 · Ngày 1', serverZone: 'AS',
    videoUrl: SAMPLE_A, fps: 60, verticalRecoilDeg: 14.2, syncOffsetMs: 0,
    caseNote: 'Giải khởi tranh 19/08/2026 · Anyone\'s Legend',
    recordedAt: new Date('2026-08-19T13:05:00+07:00'), // giờ quay MÔ PHỎNG
  },
  {
    title: 'TanVuu – Handcam POV, pha giao tranh cuối bo',
    player: 'TanVuu', stage: 'Asia Stars 2026 · Ngày 1', serverZone: 'AS',
    videoUrl: SAMPLE_B, fps: 59.6, verticalRecoilDeg: 13.8, syncOffsetMs: 4,
    caseNote: 'Giải khởi tranh 19/08/2026 · The Expendables',
    recordedAt: new Date('2026-08-19T15:40:00+07:00'), // giờ quay MÔ PHỎNG
  },
  {
    title: 'Himass – Góc máy bàn phím & chuột',
    player: 'Himass', stage: 'Asia Stars 2026 · Ngày 2', serverZone: 'KR',
    videoUrl: SAMPLE_B, fps: 57.2, verticalRecoilDeg: 15.1, syncOffsetMs: 18,
    caseNote: 'KRAFTON xác nhận mở thủ tục kỷ luật 21/09/2026',
    recordedAt: new Date('2026-08-20T14:12:00+07:00'), // giờ quay MÔ PHỎNG
  },
  {
    title: 'TanVuu – Đối chiếu timestamp với log server',
    player: 'TanVuu', stage: 'Asia Stars 2026 · Ngày 2', serverZone: 'SEA',
    videoUrl: SAMPLE_A, fps: 53.9, verticalRecoilDeg: 16.4, syncOffsetMs: 42,
    caseNote: 'Án cấm vĩnh viễn công bố 23/09/2026',
    recordedAt: new Date('2026-08-20T16:55:00+07:00'), // giờ quay MÔ PHỎNG
  },
];

await mongoose.connect(process.env.MONGODB_URI);
await EvidenceReel.deleteMany({});
await AppealSignature.deleteMany({});
await AppealDraft.deleteMany({});
await EvidenceReel.insertMany(reels);
console.log(`Đã thêm ${reels.length} clip mẫu`);
await mongoose.disconnect();
