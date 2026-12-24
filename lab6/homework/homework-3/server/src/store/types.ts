// Persistence port. MongoStore (Mongoose + Change Streams) runs in production;
// MemoryStore backs tests, the Playwright E2E server and offline demos.
import type { Reaction } from '../domain/reaction.js';
import type { MatchInput, MatchPatch, ReactionInput } from '../domain/schemas.js';
import type { MatchResult } from '../domain/types.js';

export type StoreEvent =
  | { type: 'matches'; op: 'insert' | 'update' | 'delete' | 'replace'; id: string }
  | { type: 'reaction'; reaction: Reaction };

export type StoreListener = (event: StoreEvent) => void;

export interface CreateMatchResult {
  match: MatchResult;
  /** false when an Idempotency-Key replay returned the match created earlier. */
  created: boolean;
}

export interface NewReaction extends ReactionInput {
  authorUid: string;
  authorName: string;
}

export interface Store {
  listMatches(): Promise<MatchResult[]>;
  getMatch(id: string): Promise<MatchResult | null>;
  createMatch(input: MatchInput, idempotencyKey?: string): Promise<CreateMatchResult>;
  updateMatch(id: string, patch: MatchPatch): Promise<MatchResult | null>;
  deleteMatch(id: string): Promise<boolean>;
  listReactions(query: { matchId?: string | undefined; limit: number }): Promise<Reaction[]>;
  createReaction(input: NewReaction): Promise<Reaction>;
  subscribe(listener: StoreListener): () => void;
  close(): Promise<void>;
}

/** Same body sent again under one Idempotency-Key? (playedAt compared by instant.) */
export function sameMatchInput(a: MatchInput, b: MatchResult): boolean {
  return (
    a.matchday === b.matchday &&
    a.homeTeam === b.homeTeam &&
    a.awayTeam === b.awayTeam &&
    a.homeGoals === b.homeGoals &&
    a.awayGoals === b.awayGoals &&
    a.playedAt.getTime() === b.playedAt.getTime()
  );
}

export const IDEMPOTENCY_MISMATCH = 'Idempotency-Key was already used with a different result';
export const DUPLICATE_FIXTURE = 'This fixture already has a result for that matchday';
export const DUPLICATE_REACTION = 'You already posted a reaction story for this match';
