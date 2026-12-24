import { describe, expect, it } from 'vitest';
import { makeReaction, makeSummary } from '../test/fixtures';
import { mergeReactions, newerSummary } from './state';

describe('newerSummary (realtime delta ordering)', () => {
  it('takes the first summary', () => {
    const s = makeSummary();
    expect(newerSummary(null, s)).toBe(s);
  });

  it('keeps the newer version and drops stale or replayed deltas', () => {
    const v100 = makeSummary({ version: 100, losingStreak: 4 });
    const v101 = makeSummary({ version: 101, losingStreak: 0 });
    expect(newerSummary(v100, v101)).toBe(v101);
    expect(newerSummary(v101, v100)).toBe(v101); // late push of an old state
    expect(newerSummary(v101, makeSummary({ version: 101 }))).toBe(v101); // replay
  });
});

describe('mergeReactions', () => {
  it('dedupes by id and sorts newest first', () => {
    const a = makeReaction({ id: 'a', createdAt: '2026-12-19T10:00:00.000Z' });
    const b = makeReaction({ id: 'b', createdAt: '2026-12-19T10:05:00.000Z' });
    const merged = mergeReactions([a], [b, a]);
    expect(merged.map((r) => r.id)).toEqual(['b', 'a']);
  });

  it('caps the list', () => {
    const many = Array.from({ length: 30 }, (_, i) => makeReaction({ id: `r${i}`, createdAt: new Date(2026, 0, 1, 0, i).toISOString() }));
    expect(mergeReactions([], many, 20)).toHaveLength(20);
  });
});
