import { useCallback, useRef, useState } from 'react';
import { claimPubgDrop, fetchArenaSnapshot } from '../services/pubgApi.js';

function makeClaimId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `claim-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function withServerStock(drops, dropId, remainingStock) {
  return drops.map((drop) =>
    drop.id === dropId ? { ...drop, remainingStock } : drop,
  );
}

/** Optimistically claims one drop, with a synchronous duplicate-click lock. */
export function useOptimisticClaim(drops, setDrops) {
  const inFlight = useRef(new Set());
  const dropsRef = useRef(drops);
  dropsRef.current = drops;
  const [claimStates, setClaimStates] = useState({});

  const claim = useCallback(async (dropId) => {
    if (inFlight.current.has(dropId)) return false;

    const drop = dropsRef.current.find((item) => item.id === dropId);
    if (!drop || drop.remainingStock <= 0) return false;

    inFlight.current.add(dropId);
    const claimId = makeClaimId();
    setClaimStates((current) => ({
      ...current,
      [dropId]: { status: 'pending', message: 'Đang xác nhận với máy chủ…' },
    }));
    setDrops((current) => withServerStock(current, dropId, Math.max(0, drop.remainingStock - 1)));

    try {
      const receipt = await claimPubgDrop(dropId, claimId);
      setDrops((current) => withServerStock(current, dropId, receipt.remainingStock));
      setClaimStates((current) => ({
        ...current,
        [dropId]: {
          status: 'success',
          message: 'Đã giữ phần thưởng thành công.',
          receipt,
        },
      }));
      return true;
    } catch (error) {
      if (error.status === 409 && Number.isFinite(error.payload?.remainingStock)) {
        // The server snapshot is authoritative; never restore by blindly adding one.
        setDrops((current) => withServerStock(current, dropId, error.payload.remainingStock));
      } else {
        // A network error may happen after the server committed, so reconcile first.
        try {
          const snapshot = await fetchArenaSnapshot();
          setDrops(snapshot.drops);
        } catch {
          setDrops((current) => withServerStock(current, dropId, drop.remainingStock));
        }
      }

      setClaimStates((current) => ({
        ...current,
        [dropId]: {
          status: 'error',
          message: error.message || 'Không thể xác nhận airdrop. Vui lòng thử lại.',
        },
      }));
      return false;
    } finally {
      inFlight.current.delete(dropId);
    }
  }, [setDrops]);

  return { claim, claimStates };
}
