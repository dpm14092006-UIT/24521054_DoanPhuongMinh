import { act, renderHook } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useOptimisticClaim } from './useOptimisticClaim.js';

const drop = {
  id: 'vip-finals-001',
  title: 'PVS Grand Finals VIP Pass',
  priceVnd: 1_200_000,
  remainingStock: 1,
  dropEpochMs: 0,
  expiresAtEpochMs: Number.MAX_SAFE_INTEGER,
};

function setupHook(initialDrop = drop) {
  return renderHook(() => {
    const [drops, setDrops] = useState([initialDrop]);
    return { drops, ...useOptimisticClaim(drops, setDrops) };
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useOptimisticClaim', () => {
  it('reconciles HTTP 409 to the server stock instead of blindly adding one', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 409,
      json: async () => ({ remainingStock: 0, message: 'Looted out' }),
    }));
    const { result } = setupHook();

    await act(async () => {
      await result.current.claim(drop.id);
    });

    expect(result.current.drops[0].remainingStock).toBe(0);
    expect(result.current.claimStates[drop.id].status).toBe('error');
    expect(result.current.claimStates[drop.id].message).toBe('Looted out');
  });

  it('uses a synchronous in-flight lock to ignore a second rapid claim', async () => {
    let resolveFetch;
    const fetchMock = vi.fn(() => new Promise((resolve) => { resolveFetch = resolve; }));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = setupHook();
    let firstClaim;
    let duplicateClaim;

    await act(async () => {
      firstClaim = result.current.claim(drop.id);
      duplicateClaim = result.current.claim(drop.id);
      expect(await duplicateClaim).toBe(false);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      resolveFetch({
        ok: true,
        json: async () => ({ remainingStock: 0, claimId: 'claim-test', title: drop.title }),
      });
      expect(await firstClaim).toBe(true);
    });

    expect(result.current.drops[0].remainingStock).toBe(0);
    expect(result.current.claimStates[drop.id].status).toBe('success');
  });
});
