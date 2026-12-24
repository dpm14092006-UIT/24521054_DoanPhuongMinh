// Fictional 10-club league used by `npm run seed`, SEED_DEMO and tests.
// After matchday 8, Man Dan FC sits 9th of 10 (2nd from bottom) on a 4-game losing streak.
import type { MatchInput } from '../domain/schemas.js';

export const LEAGUE_TEAMS = [
  'Man Dan FC',
  'Saigon Rivers',
  'Hanoi Comets',
  'Da Nang Gulls',
  'Hue Citadel',
  'Can Tho Delta',
  'Hai Phong Docks',
  'Nha Trang Waves',
  'Vung Tau Tides',
  'Quy Nhon Kites',
] as const;

// [matchday, home, away, homeGoals, awayGoals]
type Row = [number, string, string, number, number];

const ROWS: Row[] = [
  [1, 'Man Dan FC', 'Quy Nhon Kites', 1, 1],
  [1, 'Saigon Rivers', 'Vung Tau Tides', 3, 0],
  [1, 'Hanoi Comets', 'Nha Trang Waves', 2, 1],
  [1, 'Da Nang Gulls', 'Hai Phong Docks', 2, 0],
  [1, 'Hue Citadel', 'Can Tho Delta', 2, 1],
  [2, 'Vung Tau Tides', 'Man Dan FC', 1, 1],
  [2, 'Nha Trang Waves', 'Quy Nhon Kites', 1, 1],
  [2, 'Hai Phong Docks', 'Saigon Rivers', 0, 1],
  [2, 'Can Tho Delta', 'Hanoi Comets', 2, 1],
  [2, 'Hue Citadel', 'Da Nang Gulls', 1, 0],
  [3, 'Man Dan FC', 'Nha Trang Waves', 0, 0],
  [3, 'Vung Tau Tides', 'Hai Phong Docks', 0, 2],
  [3, 'Quy Nhon Kites', 'Can Tho Delta', 1, 2],
  [3, 'Saigon Rivers', 'Hue Citadel', 3, 0],
  [3, 'Hanoi Comets', 'Da Nang Gulls', 2, 1],
  [4, 'Hai Phong Docks', 'Man Dan FC', 0, 1],
  [4, 'Can Tho Delta', 'Nha Trang Waves', 1, 1],
  [4, 'Hue Citadel', 'Vung Tau Tides', 1, 1],
  [4, 'Da Nang Gulls', 'Quy Nhon Kites', 2, 0],
  [4, 'Hanoi Comets', 'Saigon Rivers', 2, 2],
  [5, 'Man Dan FC', 'Can Tho Delta', 0, 2],
  [5, 'Hai Phong Docks', 'Hue Citadel', 2, 2],
  [5, 'Nha Trang Waves', 'Da Nang Gulls', 1, 2],
  [5, 'Vung Tau Tides', 'Hanoi Comets', 0, 2],
  [5, 'Quy Nhon Kites', 'Saigon Rivers', 0, 3],
  [6, 'Hue Citadel', 'Man Dan FC', 3, 1],
  [6, 'Da Nang Gulls', 'Can Tho Delta', 2, 0],
  [6, 'Hanoi Comets', 'Hai Phong Docks', 3, 0],
  [6, 'Saigon Rivers', 'Nha Trang Waves', 3, 0],
  [6, 'Quy Nhon Kites', 'Vung Tau Tides', 0, 1],
  [7, 'Man Dan FC', 'Da Nang Gulls', 0, 1],
  [7, 'Hue Citadel', 'Hanoi Comets', 1, 1],
  [7, 'Can Tho Delta', 'Saigon Rivers', 0, 2],
  [7, 'Hai Phong Docks', 'Quy Nhon Kites', 3, 0],
  [7, 'Nha Trang Waves', 'Vung Tau Tides', 2, 1],
  [8, 'Hanoi Comets', 'Man Dan FC', 3, 0],
  [8, 'Saigon Rivers', 'Da Nang Gulls', 2, 0],
  [8, 'Quy Nhon Kites', 'Hue Citadel', 0, 1],
  [8, 'Vung Tau Tides', 'Can Tho Delta', 2, 1],
  [8, 'Nha Trang Waves', 'Hai Phong Docks', 1, 1],
];

/** Matchday n kicks off on a Saturday, one week apart, starting 8 Aug 2026 (19:00 UTC+7). */
export function kickoff(matchday: number): Date {
  return new Date(Date.UTC(2026, 7, 8 + (matchday - 1) * 7, 12, 0, 0));
}

export const DEMO_SEASON: MatchInput[] = ROWS.map(([matchday, homeTeam, awayTeam, homeGoals, awayGoals]) => ({
  matchday,
  homeTeam,
  awayTeam,
  homeGoals,
  awayGoals,
  playedAt: kickoff(matchday),
}));

/** Stable key so re-running the seed never duplicates a result. */
export function seedKey(m: MatchInput): string {
  return `seed-md${m.matchday}-${m.homeTeam}-${m.awayTeam}`.replace(/[^A-Za-z0-9_-]/g, '_');
}
