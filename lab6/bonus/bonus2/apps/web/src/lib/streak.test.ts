import { describe, expect, it } from 'vitest';
import { type Club, losingStreak, standing } from './streak';

const m = (date: string, goalsFor: number, goalsAgainst: number) => ({ date, opponent: 'X', goalsFor, goalsAgainst });

describe('losingStreak', () => {
  it('chưa đá trận nào = 0', () => expect(losingStreak([])).toBe(0));
  it('vừa thắng = 0', () => expect(losingStreak([m('2026-12-01', 0, 1), m('2026-12-08', 2, 0)])).toBe(0));
  it('trận hòa cắt chuỗi', () =>
    expect(losingStreak([m('2026-12-01', 0, 3), m('2026-12-08', 1, 1), m('2026-12-15', 0, 1)])).toBe(1));
  it('thua tất cả = tổng số trận', () => expect(losingStreak([m('2026-12-01', 0, 1), m('2026-12-08', 0, 2)])).toBe(2));
  it('dữ liệu lộn xộn ngày vẫn đúng', () =>
    expect(losingStreak([m('2026-12-15', 0, 1), m('2026-12-01', 3, 0), m('2026-12-08', 0, 1)])).toBe(2));
});

describe('standing', () => {
  const club = (points: number): Club => ({
    team: 'Man Dan FC', relegationSpots: 3, matches: [], reactions: [],
    table: [
      { team: 'A', points: 30, goalDiff: 9 }, { team: 'B', points: 20, goalDiff: 1 },
      { team: 'C', points: 15, goalDiff: 0 }, { team: 'Man Dan FC', points, goalDiff: -9 },
      { team: 'D', points: 5, goalDiff: -12 },
    ],
  });
  it('áp chót và khoảng cách tới vùng an toàn', () =>
    expect(standing(club(8))).toEqual({ rank: 4, total: 5, isSecondFromBottom: true, pointsToSafety: 12 }));
  it('bằng điểm thì xét hiệu số', () => expect(standing(club(5)).rank).toBe(4));
  it('ở vùng an toàn thì cách biệt = 0', () => expect(standing(club(25)).pointsToSafety).toBe(0));
});
