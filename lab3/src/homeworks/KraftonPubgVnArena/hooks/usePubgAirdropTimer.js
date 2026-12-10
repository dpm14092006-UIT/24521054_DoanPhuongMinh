import { useEffect, useState } from 'react';

function getRemainingMs(targetEpochMs, serverOffsetMs) {
  if (!Number.isFinite(targetEpochMs) || !Number.isFinite(serverOffsetMs)) return 0;
  return Math.max(0, targetEpochMs - (Date.now() + serverOffsetMs));
}

/**
 * Countdown based on an absolute epoch. A delayed callback never adds drift;
 * returning to a visible tab triggers an immediate clock resync.
 */
export function usePubgAirdropTimer(targetEpochMs, serverOffsetMs = 0) {
  const [remainingMs, setRemainingMs] = useState(() =>
    getRemainingMs(targetEpochMs, serverOffsetMs),
  );

  useEffect(() => {
    let active = true;
    let timerId;

    const syncClock = () => {
      if (!active) return;

      const remaining = getRemainingMs(targetEpochMs, serverOffsetMs);
      setRemainingMs(remaining);

      if (remaining > 0) {
        const delayToNextSecond = remaining % 1000 || 1000;
        timerId = window.setTimeout(syncClock, Math.min(1000, delayToNextSecond));
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      window.clearTimeout(timerId);
      syncClock();
    };

    syncClock();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      active = false;
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [targetEpochMs, serverOffsetMs]);

  return { remainingMs, isLive: remainingMs === 0 };
}
