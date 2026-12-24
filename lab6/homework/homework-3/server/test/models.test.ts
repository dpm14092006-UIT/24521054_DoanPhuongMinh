// Schema-level checks that run without a database connection.
import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { MatchModel } from '../src/models/Match.js';
import { ReactionModel } from '../src/models/Reaction.js';

const ok = { matchday: 9, homeTeam: 'Man Dan FC', awayTeam: 'Quy Nhon Kites', homeGoals: 0, awayGoals: 0, playedAt: new Date() };

describe('Match model', () => {
  it('accepts a valid result', async () => {
    await expect(new MatchModel(ok).validate()).resolves.toBeUndefined();
  });

  it('rejects a self-match, fractional goals and a missing kick-off', async () => {
    await expect(new MatchModel({ ...ok, awayTeam: 'Man Dan FC' }).validate()).rejects.toThrow(/cannot play itself/);
    await expect(new MatchModel({ ...ok, homeGoals: 1.5 }).validate()).rejects.toThrow();
    const { playedAt: _p, ...noDate } = ok;
    await expect(new MatchModel(noDate).validate()).rejects.toThrow(/playedAt/);
  });

  it('declares the uniqueness and newest-first indexes', () => {
    const indexes = MatchModel.schema.indexes();
    expect(indexes).toContainEqual([{ matchday: 1, homeTeam: 1, awayTeam: 1 }, expect.objectContaining({ unique: true })]);
    expect(indexes).toContainEqual([{ idempotencyKey: 1 }, expect.objectContaining({ unique: true })]);
    expect(indexes).toContainEqual([{ playedAt: -1, createdAt: -1 }, expect.anything()]);
  });
});

describe('Reaction model', () => {
  const story = { matchId: new Types.ObjectId(), authorUid: 'u1', authorName: 'Fan', mood: 'hopeful', text: 'Next week', expiresAt: new Date() };

  it('validates mood and text length', async () => {
    await expect(new ReactionModel(story).validate()).resolves.toBeUndefined();
    await expect(new ReactionModel({ ...story, mood: 'ecstatic' }).validate()).rejects.toThrow();
    await expect(new ReactionModel({ ...story, text: 'x'.repeat(281) }).validate()).rejects.toThrow();
  });

  it('declares a createdAt-descending compound index, one-per-fan and TTL indexes', () => {
    const indexes = ReactionModel.schema.indexes();
    expect(indexes).toContainEqual([{ matchId: 1, createdAt: -1 }, expect.anything()]);
    expect(indexes).toContainEqual([{ matchId: 1, authorUid: 1 }, expect.objectContaining({ unique: true })]);
    expect(indexes).toContainEqual([{ expiresAt: 1 }, expect.objectContaining({ expireAfterSeconds: 0 })]);
  });
});
