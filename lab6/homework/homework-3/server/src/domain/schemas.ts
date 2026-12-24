// Zod runtime boundaries for every request body and query string.
import { z } from 'zod';

const teamName = z.string().trim().min(2).max(40);
const goals = z.number().int().min(0).max(30);

export const matchInputSchema = z
  .object({
    matchday: z.number().int().min(1).max(60),
    homeTeam: teamName,
    awayTeam: teamName,
    homeGoals: goals,
    awayGoals: goals,
    playedAt: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
  })
  .strict()
  .refine((m) => m.homeTeam !== m.awayTeam, {
    error: 'A team cannot play itself',
    path: ['awayTeam'],
  });
export type MatchInput = z.output<typeof matchInputSchema>;

/** Corrections may change the score or kick-off time, not who played. */
export const matchPatchSchema = z
  .object({
    homeGoals: goals,
    awayGoals: goals,
    playedAt: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
    matchday: z.number().int().min(1).max(60),
  })
  .partial()
  .strict()
  .refine((p) => Object.keys(p).length > 0, { error: 'Nothing to update' });
export type MatchPatch = z.output<typeof matchPatchSchema>;

export const MOODS = ['furious', 'heartbroken', 'hopeful', 'proud'] as const;
export type Mood = (typeof MOODS)[number];

export const reactionInputSchema = z
  .object({
    matchId: z.string().trim().min(1).max(64),
    mood: z.enum(MOODS),
    text: z.string().trim().min(1).max(280),
  })
  .strict();
export type ReactionInput = z.output<typeof reactionInputSchema>;

export const reactionQuerySchema = z.object({
  matchId: z.string().trim().min(1).max(64).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const idParamSchema = z.object({ id: z.string().trim().min(1).max(64) });

/** Idempotency-Key header: client-generated UUID or similar opaque token. */
export const idempotencyKeySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{8,128}$/, 'Idempotency-Key must be 8-128 URL-safe characters');
