import { z } from 'zod';

export const ClubSchema = z.object({
  team: z.string(),
  relegationSpots: z.number().int().positive(),
  matches: z.array(z.object({
    date: z.iso.date(),
    opponent: z.string(),
    goalsFor: z.number().int().min(0),
    goalsAgainst: z.number().int().min(0),
  })),
  table: z.array(z.object({ team: z.string(), points: z.number().int(), goalDiff: z.number().int() })),
  reactions: z.array(z.object({ id: z.string(), title: z.string(), text: z.string() })),
});
export type Club = z.infer<typeof ClubSchema>;

// Đếm số trận thua LIÊN TIẾP tính từ trận gần nhất; hòa hoặc thắng là cắt chuỗi.
export function losingStreak(matches: Club['matches']): number {
  const newestFirst = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  const firstNonLoss = newestFirst.findIndex((m) => m.goalsFor >= m.goalsAgainst);
  return firstNonLoss === -1 ? newestFirst.length : firstNonLoss;
}

export function standing(club: Club) {
  const sorted = [...club.table].sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff);
  const index = sorted.findIndex((r) => r.team === club.team);
  const me = sorted[index];
  if (!me) throw new Error(`Không thấy ${club.team} trong bảng xếp hạng`);
  const fromBottom = sorted.length - index;
  const safe = sorted[sorted.length - club.relegationSpots - 1];
  return {
    rank: index + 1,
    total: sorted.length,
    isSecondFromBottom: fromBottom === 2,
    pointsToSafety: safe && fromBottom <= club.relegationSpots ? safe.points - me.points : 0,
  };
}
