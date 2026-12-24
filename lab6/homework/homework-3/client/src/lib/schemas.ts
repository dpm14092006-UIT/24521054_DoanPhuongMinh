// Zod schemas for every payload that crosses the network boundary (REST and Pusher).
import { z } from 'zod';

export const outcomeSchema = z.enum(['W', 'D', 'L']);
export type Outcome = z.infer<typeof outcomeSchema>;

export const standingRowSchema = z.object({
  position: z.number().int().positive(),
  team: z.string(),
  played: z.number().int().nonnegative(),
  won: z.number().int().nonnegative(),
  drawn: z.number().int().nonnegative(),
  lost: z.number().int().nonnegative(),
  goalsFor: z.number().int().nonnegative(),
  goalsAgainst: z.number().int().nonnegative(),
  goalDifference: z.number().int(),
  points: z.number().int().nonnegative(),
  form: z.array(outcomeSchema).max(5),
});
export type StandingRow = z.infer<typeof standingRowSchema>;

export const teamMatchSchema = z.object({
  id: z.string(),
  matchday: z.number().int().positive(),
  opponent: z.string(),
  venue: z.enum(['home', 'away']),
  goalsFor: z.number().int().nonnegative(),
  goalsAgainst: z.number().int().nonnegative(),
  outcome: outcomeSchema,
  playedAt: z.iso.datetime({ offset: true }),
});
export type TeamMatch = z.infer<typeof teamMatchSchema>;

export const trackerSummarySchema = z.object({
  team: z.string(),
  teamsCount: z.number().int().nonnegative(),
  played: z.number().int().nonnegative(),
  losingStreak: z.number().int().nonnegative(),
  longestLosingStreak: z.number().int().nonnegative(),
  position: z.number().int().positive().nullable(),
  previousPosition: z.number().int().positive().nullable(),
  positionChange: z.number().int(),
  secondFromBottom: z.object({ team: z.string(), points: z.number().int() }).nullable(),
  isSecondFromBottom: z.boolean(),
  pointsAboveSecondFromBottom: z.number().int().nullable(),
  pointsAboveBottom: z.number().int().nullable(),
  standings: z.array(standingRowSchema),
  recent: z.array(teamMatchSchema),
  generatedAt: z.iso.datetime({ offset: true }),
  version: z.number().int().nonnegative(),
});
export type TrackerSummary = z.infer<typeof trackerSummarySchema>;

export const MOODS = ['furious', 'heartbroken', 'hopeful', 'proud'] as const;
export const moodSchema = z.enum(MOODS);
export type Mood = z.infer<typeof moodSchema>;

export const reactionSchema = z.object({
  id: z.string(),
  matchId: z.string(),
  authorName: z.string(),
  mood: moodSchema,
  text: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
  expiresAt: z.iso.datetime({ offset: true }),
});
export type Reaction = z.infer<typeof reactionSchema>;

export const reactionListSchema = z.object({ reactions: z.array(reactionSchema) });
export const reactionResponseSchema = z.object({ reaction: reactionSchema });

export const meSchema = z.object({
  user: z.object({ uid: z.string(), name: z.string(), isAdmin: z.boolean() }),
});
export type Me = z.infer<typeof meSchema>['user'];

export const matchSchema = z.object({
  id: z.string(),
  matchday: z.number().int(),
  homeTeam: z.string(),
  awayTeam: z.string(),
  homeGoals: z.number().int(),
  awayGoals: z.number().int(),
  playedAt: z.iso.datetime({ offset: true }),
});
export const matchResponseSchema = z.object({ match: matchSchema });
export type MatchJson = z.infer<typeof matchSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    issues: z.array(z.object({ path: z.string(), message: z.string() })).optional(),
  }),
});

/** Client-side form validation, mirrors the server's Zod schemas. */
export const reactionFormSchema = z.object({
  matchId: z.string().min(1, 'Choose a match'),
  mood: moodSchema,
  text: z.string().trim().min(1, 'Write your reaction').max(280, 'Keep it under 280 characters'),
});

export const matchFormSchema = z
  .object({
    matchday: z.coerce.number().int().min(1, 'Matchday must be 1 or more').max(60),
    homeTeam: z.string().min(2, 'Choose the home team'),
    awayTeam: z.string().min(2, 'Choose the away team'),
    homeGoals: z.coerce.number().int().min(0, 'Goals cannot be negative').max(30),
    awayGoals: z.coerce.number().int().min(0, 'Goals cannot be negative').max(30),
    playedAt: z.string().min(1, 'Choose the kick-off time'),
  })
  .refine((m) => m.homeTeam !== m.awayTeam, { error: 'A team cannot play itself', path: ['awayTeam'] });
export type MatchForm = z.output<typeof matchFormSchema>;
