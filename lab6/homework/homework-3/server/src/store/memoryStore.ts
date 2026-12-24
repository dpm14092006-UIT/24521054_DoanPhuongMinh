// In-memory Store with the same uniqueness rules as the Mongo indexes.
import { randomUUID } from 'node:crypto';
import { ConflictError } from '../domain/errors.js';
import type { Reaction } from '../domain/reaction.js';
import type { MatchInput, MatchPatch } from '../domain/schemas.js';
import type { MatchResult } from '../domain/types.js';
import {
  DUPLICATE_FIXTURE,
  DUPLICATE_REACTION,
  IDEMPOTENCY_MISMATCH,
  sameMatchInput,
  type CreateMatchResult,
  type NewReaction,
  type Store,
  type StoreEvent,
  type StoreListener,
} from './types.js';

export interface MemoryStoreOptions {
  reactionTtlMs?: number;
  now?: () => Date;
  newId?: () => string;
}

export class MemoryStore implements Store {
  private readonly matches = new Map<string, MatchResult>();
  private readonly idempotency = new Map<string, string>();
  private readonly reactions = new Map<string, Reaction>();
  private readonly listeners = new Set<StoreListener>();
  private readonly reactionTtlMs: number;
  private readonly now: () => Date;
  private readonly newId: () => string;

  constructor(options: MemoryStoreOptions = {}) {
    this.reactionTtlMs = options.reactionTtlMs ?? 48 * 3600_000;
    this.now = options.now ?? (() => new Date());
    this.newId = options.newId ?? (() => randomUUID().replaceAll('-', '').slice(0, 24));
  }

  private emit(event: StoreEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  listMatches(): Promise<MatchResult[]> {
    return Promise.resolve([...this.matches.values()].map((m) => ({ ...m })));
  }

  getMatch(id: string): Promise<MatchResult | null> {
    const m = this.matches.get(id);
    return Promise.resolve(m ? { ...m } : null);
  }

  createMatch(input: MatchInput, idempotencyKey?: string): Promise<CreateMatchResult> {
    if (idempotencyKey) {
      const existingId = this.idempotency.get(idempotencyKey);
      const existing = existingId ? this.matches.get(existingId) : undefined;
      if (existing) {
        if (!sameMatchInput(input, existing)) {
          return Promise.reject(new ConflictError(IDEMPOTENCY_MISMATCH));
        }
        return Promise.resolve({ match: { ...existing }, created: false });
      }
    }
    for (const m of this.matches.values()) {
      if (
        m.matchday === input.matchday &&
        m.homeTeam === input.homeTeam &&
        m.awayTeam === input.awayTeam
      ) {
        return Promise.reject(new ConflictError(DUPLICATE_FIXTURE));
      }
    }
    const now = this.now();
    const match: MatchResult = { ...input, id: this.newId(), createdAt: now, updatedAt: now };
    this.matches.set(match.id, match);
    if (idempotencyKey) this.idempotency.set(idempotencyKey, match.id);
    this.emit({ type: 'matches', op: 'insert', id: match.id });
    return Promise.resolve({ match: { ...match }, created: true });
  }

  updateMatch(id: string, patch: MatchPatch): Promise<MatchResult | null> {
    const current = this.matches.get(id);
    if (!current) return Promise.resolve(null);
    // Drop keys Zod left undefined so they never overwrite stored values.
    const defined = Object.fromEntries(
      Object.entries(patch).filter(([, v]) => v !== undefined),
    ) as Partial<Pick<MatchResult, 'matchday' | 'homeGoals' | 'awayGoals' | 'playedAt'>>;
    const next: MatchResult = { ...current, ...defined, updatedAt: this.now() };
    for (const m of this.matches.values()) {
      if (
        m.id !== id &&
        m.matchday === next.matchday &&
        m.homeTeam === next.homeTeam &&
        m.awayTeam === next.awayTeam
      ) {
        return Promise.reject(new ConflictError(DUPLICATE_FIXTURE));
      }
    }
    this.matches.set(id, next);
    this.emit({ type: 'matches', op: 'update', id });
    return Promise.resolve({ ...next });
  }

  deleteMatch(id: string): Promise<boolean> {
    const existed = this.matches.delete(id);
    if (existed) {
      for (const [key, matchId] of this.idempotency) {
        if (matchId === id) this.idempotency.delete(key);
      }
      // Mirror a cascade: stories about a deleted result go too.
      for (const [rid, r] of this.reactions) if (r.matchId === id) this.reactions.delete(rid);
      this.emit({ type: 'matches', op: 'delete', id });
    }
    return Promise.resolve(existed);
  }

  listReactions(query: { matchId?: string | undefined; limit: number }): Promise<Reaction[]> {
    const now = this.now().getTime();
    const list = [...this.reactions.values()]
      .filter((r) => r.expiresAt.getTime() > now)
      .filter((r) => query.matchId === undefined || r.matchId === query.matchId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id.localeCompare(a.id))
      .slice(0, query.limit);
    return Promise.resolve(list.map((r) => ({ ...r })));
  }

  createReaction(input: NewReaction): Promise<Reaction> {
    for (const r of this.reactions.values()) {
      if (r.matchId === input.matchId && r.authorUid === input.authorUid) {
        return Promise.reject(new ConflictError(DUPLICATE_REACTION));
      }
    }
    const now = this.now();
    const reaction: Reaction = {
      ...input,
      id: this.newId(),
      createdAt: now,
      expiresAt: new Date(now.getTime() + this.reactionTtlMs),
    };
    this.reactions.set(reaction.id, reaction);
    this.emit({ type: 'reaction', reaction: { ...reaction } });
    return Promise.resolve({ ...reaction });
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  close(): Promise<void> {
    this.listeners.clear();
    return Promise.resolve();
  }
}
