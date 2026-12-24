// Pure state helpers for realtime merging (unit-tested without React).
import type { Reaction, TrackerSummary } from './schemas';

/** Keep whichever summary is newest. Out-of-order or replayed deltas are dropped. */
export function newerSummary(current: TrackerSummary | null, incoming: TrackerSummary): TrackerSummary {
  if (!current) return incoming;
  return incoming.version > current.version ? incoming : current;
}

/** Merge stories by id, newest first, capped. A story already shown is never duplicated. */
export function mergeReactions(current: readonly Reaction[], incoming: readonly Reaction[], cap = 20): Reaction[] {
  const byId = new Map<string, Reaction>();
  for (const r of [...incoming, ...current]) if (!byId.has(r.id)) byId.set(r.id, r);
  return [...byId.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id))
    .slice(0, cap);
}
