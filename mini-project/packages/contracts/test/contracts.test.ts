import { describe, expect, it } from 'vitest';
import { CreatePostSchema, currentLosingStreak, deltaToSecondFromBottom, type Match, SignRequestSchema } from '../src';

const m = (round: number, gf: number, ga: number): Match => ({ round, opponent: `Đội ${round}`, goalsFor: gf, goalsAgainst: ga, playedAt: '2026-11-01' });

describe('chuỗi thua', () => {
  it('đếm từ trận mới nhất, dừng ở trận không thua', () => expect(currentLosingStreak([m(1, 0, 1), m(2, 1, 1), m(3, 0, 2), m(4, 1, 3)])).toBe(2));
  it('hòa cắt chuỗi', () => expect(currentLosingStreak([m(1, 0, 1), m(2, 2, 2)])).toBe(0));
  it('không theo thứ tự đầu vào', () => expect(currentLosingStreak([m(3, 0, 1), m(1, 3, 0), m(2, 0, 4)])).toBe(2));
  it('chưa đá trận nào thì 0', () => expect(currentLosingStreak([])).toBe(0));
});

describe('khoảng cách với vị trí áp chót', () => {
  const table = [
    { team: 'A', played: 10, points: 20, goalDiff: 5 },
    { team: 'B', played: 10, points: 9, goalDiff: -4 },
    { team: 'C', played: 10, points: 9, goalDiff: -6 },
    { team: 'D', played: 10, points: 4, goalDiff: -12 },
  ];
  it('đội đứng áp chót có delta 0', () => expect(deltaToSecondFromBottom(table, 'C')).toMatchObject({ position: 3, delta: 0 }));
  it('hiệu số phân định khi bằng điểm', () => expect(deltaToSecondFromBottom(table, 'B').position).toBe(2));
  it('đội bét bảng có delta âm', () => expect(deltaToSecondFromBottom(table, 'D').delta).toBe(-5));
  it('đội không có trong bảng thì báo lỗi', () => expect(() => deltaToSecondFromBottom(table, 'X')).toThrow());
});

describe('Zod biên giới', () => {
  it('chặn MIME lạ và file > 5MB', () => {
    expect(SignRequestSchema.safeParse({ mimeType: 'application/x-msdownload', size: 10 }).success).toBe(false);
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: 5 * 1024 * 1024 + 1 }).success).toBe(false);
    expect(SignRequestSchema.safeParse({ mimeType: 'image/png', size: 1000 }).success).toBe(true);
  });
  it('chỉ nhận ảnh trên res.cloudinary.com qua https', () => {
    const base = { caption: 'Ảnh mẫu', track: 'B', clientRequestId: crypto.randomUUID() } as const;
    expect(CreatePostSchema.safeParse({ ...base, mediaUrl: 'https://res.cloudinary.com/demo/image/upload/a.jpg' }).success).toBe(true);
    expect(CreatePostSchema.safeParse({ ...base, mediaUrl: 'https://evil.example/a.jpg' }).success).toBe(false);
    expect(CreatePostSchema.safeParse({ ...base, mediaUrl: 'http://res.cloudinary.com/demo/a.jpg' }).success).toBe(false);
  });
});
