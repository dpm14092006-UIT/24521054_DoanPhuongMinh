import { describe, expect, it } from 'vitest';
import {
  idempotencyKeySchema,
  matchInputSchema,
  matchPatchSchema,
  reactionInputSchema,
  reactionQuerySchema,
} from '../src/domain/schemas.js';

const valid = {
  matchday: 9,
  homeTeam: 'Man Dan FC',
  awayTeam: 'Quy Nhon Kites',
  homeGoals: 0,
  awayGoals: 0,
  playedAt: '2026-10-03T19:00:00+07:00',
};

describe('matchInputSchema', () => {
  it('accepts a valid result and parses the kick-off time', () => {
    const m = matchInputSchema.parse(valid);
    expect(m.playedAt.toISOString()).toBe('2026-10-03T12:00:00.000Z');
  });

  it('trims team names', () => {
    expect(matchInputSchema.parse({ ...valid, homeTeam: '  Man Dan FC ' }).homeTeam).toBe('Man Dan FC');
  });

  it.each([
    ['a team playing itself', { awayTeam: 'Man Dan FC' }],
    ['negative goals', { homeGoals: -1 }],
    ['fractional goals', { awayGoals: 1.5 }],
    ['matchday 0', { matchday: 0 }],
    ['a date without timezone', { playedAt: '2026-10-03 19:00' }],
    ['an unknown field', { injected: true }],
    ['a one-letter team', { homeTeam: 'X' }],
  ])('rejects %s', (_label, change) => {
    expect(matchInputSchema.safeParse({ ...valid, ...change }).success).toBe(false);
  });
});

describe('matchPatchSchema', () => {
  it('accepts a score correction', () => {
    expect(matchPatchSchema.parse({ homeGoals: 1 })).toEqual({ homeGoals: 1 });
  });
  it('rejects an empty patch and changing the teams', () => {
    expect(matchPatchSchema.safeParse({}).success).toBe(false);
    expect(matchPatchSchema.safeParse({ homeTeam: 'Other FC' }).success).toBe(false);
  });
});

describe('reaction schemas', () => {
  it('accepts a story and trims it', () => {
    expect(reactionInputSchema.parse({ matchId: 'abc', mood: 'hopeful', text: '  Next week!  ' }).text).toBe('Next week!');
  });
  it('rejects empty, too long and unknown moods', () => {
    expect(reactionInputSchema.safeParse({ matchId: 'a', mood: 'hopeful', text: '   ' }).success).toBe(false);
    expect(reactionInputSchema.safeParse({ matchId: 'a', mood: 'hopeful', text: 'x'.repeat(281) }).success).toBe(false);
    expect(reactionInputSchema.safeParse({ matchId: 'a', mood: 'ecstatic', text: 'hi' }).success).toBe(false);
  });
  it('defaults and caps the list limit', () => {
    expect(reactionQuerySchema.parse({}).limit).toBe(20);
    expect(reactionQuerySchema.safeParse({ limit: '500' }).success).toBe(false);
  });
});

describe('idempotencyKeySchema', () => {
  it('accepts a UUID and rejects short or unsafe keys', () => {
    expect(idempotencyKeySchema.safeParse('3f2b8c1e-9d4a-4b7e-8f00-123456789abc').success).toBe(true);
    expect(idempotencyKeySchema.safeParse('abc').success).toBe(false);
    expect(idempotencyKeySchema.safeParse('bad key with spaces').success).toBe(false);
  });
});
