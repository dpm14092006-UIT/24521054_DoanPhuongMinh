// Test helpers: build MatchResult fixtures quickly.
import type { MatchResult } from '../src/domain/types.js';

let seq = 0;
export const T = 'Man Dan FC';

export function match(
  matchday: number,
  homeTeam: string,
  awayTeam: string,
  homeGoals: number,
  awayGoals: number,
  playedAt: Date = new Date(Date.UTC(2026, 7, matchday * 7)),
): MatchResult {
  seq++;
  return {
    id: `m${String(seq).padStart(4, '0')}`,
    matchday,
    homeTeam,
    awayTeam,
    homeGoals,
    awayGoals,
    playedAt,
    createdAt: playedAt,
    updatedAt: playedAt,
  };
}

/** Result from the tracked team's point of view at home: 'L' = 0-1, 'D' = 1-1, 'W' = 2-0. */
export function seq_(outcomes: string, opponent = 'Rival FC'): MatchResult[] {
  return Array.from(outcomes).map((o, i) => {
    const score: Record<string, [number, number]> = { L: [0, 1], D: [1, 1], W: [2, 0] };
    const [h, a] = score[o] ?? [0, 0];
    return match(i + 1, T, opponent, h, a);
  });
}
