/** @typedef {'WARMUP' | 'AIRDROP_LIVE' | 'LOOTED_OUT' | 'EXPIRED'} DropPhase */

/**
 * @typedef {Object} PubgCrateDrop
 * @property {string} id
 * @property {string} title
 * @property {number} priceVnd
 * @property {number} remainingStock
 * @property {number} dropEpochMs
 */

/**
 * @typedef {Object} PubgVnSquadStanding
 * @property {'te' | 'ces' | 'ge' | 'agg'} squadId
 * @property {string} squadName
 * @property {number} wwcdCount
 * @property {number} placementPts
 * @property {number} killPts
 */

/** @type {ReadonlyArray<DropPhase>} */
export const DROP_PHASES = Object.freeze([
  'WARMUP',
  'AIRDROP_LIVE',
  'LOOTED_OUT',
  'EXPIRED',
]);
