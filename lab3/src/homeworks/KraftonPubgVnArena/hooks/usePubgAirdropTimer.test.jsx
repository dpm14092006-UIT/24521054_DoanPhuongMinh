import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePubgAirdropTimer } from './usePubgAirdropTimer.js';

const originalVisibilityDescriptor = Object.getOwnPropertyDescriptor(document, 'visibilityState');

afterEach(() => {
  if (originalVisibilityDescriptor) {
    Object.defineProperty(document, 'visibilityState', originalVisibilityDescriptor);
  }
  vi.useRealTimers();
});

describe('usePubgAirdropTimer', () => {
  it('recalculates from the epoch when a background tab becomes visible', () => {
    vi.useFakeTimers();
    vi.setSystemTime(0);
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });

    const { result, unmount } = renderHook(() => usePubgAirdropTimer(120_000));
    expect(result.current.remainingMs).toBe(120_000);

    act(() => {
      vi.setSystemTime(90_000);
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.remainingMs).toBe(30_000);
    unmount();
  });

  it('applies the server clock offset and never returns a negative value', () => {
    vi.useFakeTimers();
    vi.setSystemTime(10_000);

    const { result, unmount } = renderHook(() => usePubgAirdropTimer(11_000, 500));
    expect(result.current.remainingMs).toBe(500);

    act(() => {
      vi.setSystemTime(12_000);
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(result.current.remainingMs).toBe(0);
    expect(result.current.isLive).toBe(true);
    unmount();
  });
});
