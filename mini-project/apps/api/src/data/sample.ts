import type { Dossier, Match, TableRow } from '@s3t/contracts';

// ⚠️ TOÀN BỘ dữ liệu trong file này là NỘI DUNG MẪU để chạy thử.
// Không mô tả người, đội bóng hay sự việc có thật. Thay bằng nguồn đã kiểm chứng trước khi công bố.

export const SAMPLE_NOTE = 'Nội dung mẫu, cần thay bằng nguồn đã kiểm chứng.';

export const sampleDossiers: Dossier[] = [
  {
    _id: 'ho-so-mau-1',
    title: 'Hồ sơ mẫu 1: Kiến nghị cải thiện an toàn hẻm',
    summary: 'Ví dụ cách trình bày một hồ sơ cộng đồng có nguồn rõ ràng.',
    isSample: true,
    petitionId: 'kien-nghi-mau',
    sections: [
      { heading: 'Bối cảnh', body: 'Đoạn mô tả bối cảnh viết bằng lời trung lập, chỉ nêu điều đã được kiểm chứng.', sourceNote: SAMPLE_NOTE },
      { heading: 'Nguồn pháp lý', body: 'Liệt kê văn bản pháp luật liên quan kèm số hiệu và đường dẫn chính thức.', sourceNote: SAMPLE_NOTE },
      { heading: 'Ý kiến cộng đồng', body: 'Tóm tắt ý kiến đã được người nói đồng ý công khai.', sourceNote: SAMPLE_NOTE },
    ],
  },
  {
    _id: 'ho-so-mau-2',
    title: 'Hồ sơ mẫu 2: Đề xuất thêm đèn chiếu sáng',
    summary: 'Hồ sơ mẫu thứ hai để thử điều hướng /dossier/:id.',
    isSample: true,
    petitionId: 'kien-nghi-mau',
    sections: [{ heading: 'Đề xuất', body: 'Nội dung đề xuất mẫu.', sourceNote: SAMPLE_NOTE }],
  },
];

export const samplePetition = { _id: 'kien-nghi-mau', title: 'Kiến nghị mẫu (dữ liệu thử)', goal: 1000 };

export const SAMPLE_TEAM = 'Man Dan FC';
export const sampleMatches: Match[] = [
  { round: 1, opponent: 'Đội mẫu Alpha', goalsFor: 2, goalsAgainst: 1, playedAt: '2026-09-06' },
  { round: 2, opponent: 'Đội mẫu Bravo', goalsFor: 1, goalsAgainst: 1, playedAt: '2026-09-13' },
  { round: 3, opponent: 'Đội mẫu Charlie', goalsFor: 0, goalsAgainst: 2, playedAt: '2026-09-20' },
  { round: 4, opponent: 'Đội mẫu Delta', goalsFor: 1, goalsAgainst: 3, playedAt: '2026-09-27' },
  { round: 5, opponent: 'Đội mẫu Echo', goalsFor: 0, goalsAgainst: 1, playedAt: '2026-10-04' },
  { round: 6, opponent: 'Đội mẫu Foxtrot', goalsFor: 2, goalsAgainst: 4, playedAt: '2026-10-18' },
];
export const sampleTable: TableRow[] = [
  { team: 'Đội mẫu Alpha', played: 6, points: 14, goalDiff: 7 },
  { team: 'Đội mẫu Bravo', played: 6, points: 11, goalDiff: 3 },
  { team: 'Đội mẫu Charlie', played: 6, points: 9, goalDiff: 1 },
  { team: 'Đội mẫu Delta', played: 6, points: 7, goalDiff: -1 },
  { team: 'Đội mẫu Echo', played: 6, points: 5, goalDiff: -3 },
  { team: SAMPLE_TEAM, played: 6, points: 4, goalDiff: -5 },
  { team: 'Đội mẫu Foxtrot', played: 6, points: 2, goalDiff: -9 },
];

export const sampleReels = [
  { title: 'Reel mẫu: góc nhìn tay cầm 60fps', videoUrl: '/media/reel-mau.webm', posterUrl: '/media/reel-mau.webp', clientRequestId: '00000000-0000-4000-8000-000000000001' },
];
