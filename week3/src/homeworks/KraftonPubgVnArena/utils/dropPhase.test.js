import { describe, expect, it } from 'vitest';
import { getDropPhase } from './dropPhase.js';

const baseDrop = {
  dropEpochMs: 1_000,
  expiresAtEpochMs: 5_000,
  remainingStock: 2,
};

describe('getDropPhase', () => {
  it('covers the four arena phases', () => {
    expect(getDropPhase(baseDrop, 999)).toBe('WARMUP');
    expect(getDropPhase(baseDrop, 1_000)).toBe('AIRDROP_LIVE');
    expect(getDropPhase({ ...baseDrop, remainingStock: 0 }, 2_000)).toBe('LOOTED_OUT');
    expect(getDropPhase(baseDrop, 5_000)).toBe('EXPIRED');
  });
});
