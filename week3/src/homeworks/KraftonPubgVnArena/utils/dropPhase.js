/**
 * @param {{ remainingStock: number, dropEpochMs: number, expiresAtEpochMs: number }} drop
 * @param {number} serverNowMs
 * @returns {import('../types/pubg.js').DropPhase}
 */
export function getDropPhase(drop, serverNowMs) {
  if (drop.remainingStock <= 0) return 'LOOTED_OUT';
  if (serverNowMs >= drop.expiresAtEpochMs) return 'EXPIRED';
  if (serverNowMs < drop.dropEpochMs) return 'WARMUP';
  return 'AIRDROP_LIVE';
}
