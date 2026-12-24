// Mongo-backed Store. Change Streams (Atlas replica set) feed the realtime relay, so a
// result written by any API instance, Compass or a seed script reaches every browser.
import mongoose from 'mongoose';
import { ConflictError } from '../domain/errors.js';
import type { Reaction } from '../domain/reaction.js';
import type { MatchInput, MatchPatch } from '../domain/schemas.js';
import type { MatchResult } from '../domain/types.js';
import { MatchModel } from '../models/Match.js';
import { ReactionModel } from '../models/Reaction.js';
import { matchChangeToEvent, reactionChangeToEvent, type RawChange } from './changeEvents.js';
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

interface LeanMatch {
  _id: mongoose.Types.ObjectId;
  matchday: number;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  playedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface LeanReaction {
  _id: mongoose.Types.ObjectId;
  matchId: mongoose.Types.ObjectId;
  authorUid: string;
  authorName: string;
  mood: Reaction['mood'];
  text: string;
  createdAt: Date;
  expiresAt: Date;
}

function toMatch(d: LeanMatch): MatchResult {
  return {
    id: d._id.toHexString(),
    matchday: d.matchday,
    homeTeam: d.homeTeam,
    awayTeam: d.awayTeam,
    homeGoals: d.homeGoals,
    awayGoals: d.awayGoals,
    playedAt: d.playedAt,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function toReaction(d: LeanReaction): Reaction {
  return {
    id: d._id.toHexString(),
    matchId: d.matchId.toHexString(),
    authorUid: d.authorUid,
    authorName: d.authorName,
    mood: d.mood,
    text: d.text,
    createdAt: d.createdAt,
    expiresAt: d.expiresAt,
  };
}

function isDuplicateKey(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && err.code === 11000;
}

const isObjectId = (id: string) => mongoose.isObjectIdOrHexString(id);

export interface MongoStoreOptions {
  reactionTtlMs?: number;
  /** Disable to emit events locally (e.g. a standalone mongod without a replica set). */
  changeStreams?: boolean;
}

export class MongoStore implements Store {
  private readonly listeners = new Set<StoreListener>();
  private readonly reactionTtlMs: number;
  private streamsActive = false;
  private readonly streams: { close: () => Promise<unknown> }[] = [];

  constructor(options: MongoStoreOptions = {}) {
    this.reactionTtlMs = options.reactionTtlMs ?? 48 * 3600_000;
    if (options.changeStreams !== false) this.startChangeStreams();
  }

  static async connect(uri: string, options: MongoStoreOptions = {}): Promise<MongoStore> {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
    await Promise.all([MatchModel.syncIndexes(), ReactionModel.syncIndexes()]);
    return new MongoStore(options);
  }

  private emit(event: StoreEvent): void {
    for (const listener of this.listeners) listener(event);
  }

  /** Local emit only when Change Streams are not running, so events are never doubled. */
  private emitLocal(event: StoreEvent): void {
    if (!this.streamsActive) this.emit(event);
  }

  private startChangeStreams(): void {
    try {
      const matchStream = MatchModel.watch([], { fullDocument: 'updateLookup' });
      const reactionStream = ReactionModel.watch([], { fullDocument: 'updateLookup' });
      this.streamsActive = true;
      matchStream.on('change', (c: RawChange) => {
        const e = matchChangeToEvent(c);
        if (e) this.emit(e);
      });
      reactionStream.on('change', (c: RawChange) => {
        const e = reactionChangeToEvent(c);
        if (e) this.emit(e);
      });
      for (const s of [matchStream, reactionStream]) {
        s.on('error', (err: unknown) => {
          // Standalone mongod or a lost connection: fall back to local events.
          console.warn('[change-stream] stopped, falling back to local events:', String(err));
          this.streamsActive = false;
        });
        this.streams.push(s);
      }
    } catch (err) {
      console.warn('[change-stream] unavailable, using local events:', String(err));
      this.streamsActive = false;
    }
  }

  async listMatches(): Promise<MatchResult[]> {
    const docs = await MatchModel.find().sort({ playedAt: -1, createdAt: -1 }).lean<LeanMatch[]>();
    return docs.map(toMatch);
  }

  async getMatch(id: string): Promise<MatchResult | null> {
    if (!isObjectId(id)) return null;
    const doc = await MatchModel.findById(id).lean<LeanMatch>();
    return doc ? toMatch(doc) : null;
  }

  async createMatch(input: MatchInput, idempotencyKey?: string): Promise<CreateMatchResult> {
    if (idempotencyKey) {
      const existing = await MatchModel.findOne({ idempotencyKey }).lean<LeanMatch>();
      if (existing) {
        const match = toMatch(existing);
        if (!sameMatchInput(input, match)) throw new ConflictError(IDEMPOTENCY_MISMATCH);
        return { match, created: false };
      }
    }
    try {
      const doc = await MatchModel.create({ ...input, ...(idempotencyKey ? { idempotencyKey } : {}) });
      const match = toMatch(doc.toObject());
      this.emitLocal({ type: 'matches', op: 'insert', id: match.id });
      return { match, created: true };
    } catch (err) {
      if (!isDuplicateKey(err)) throw err;
      // Two concurrent requests with one key: the loser returns the winner's document.
      if (idempotencyKey) {
        const winner = await MatchModel.findOne({ idempotencyKey }).lean<LeanMatch>();
        if (winner) {
          const match = toMatch(winner);
          if (!sameMatchInput(input, match)) throw new ConflictError(IDEMPOTENCY_MISMATCH);
          return { match, created: false };
        }
      }
      throw new ConflictError(DUPLICATE_FIXTURE);
    }
  }

  async updateMatch(id: string, patch: MatchPatch): Promise<MatchResult | null> {
    if (!isObjectId(id)) return null;
    try {
      const doc = await MatchModel.findByIdAndUpdate(id, patch, {
        returnDocument: 'after',
        runValidators: true,
      }).lean<LeanMatch>();
      if (!doc) return null;
      this.emitLocal({ type: 'matches', op: 'update', id });
      return toMatch(doc);
    } catch (err) {
      if (isDuplicateKey(err)) throw new ConflictError(DUPLICATE_FIXTURE);
      throw err;
    }
  }

  async deleteMatch(id: string): Promise<boolean> {
    if (!isObjectId(id)) return false;
    const res = await MatchModel.deleteOne({ _id: id });
    if (res.deletedCount === 0) return false;
    await ReactionModel.deleteMany({ matchId: id });
    this.emitLocal({ type: 'matches', op: 'delete', id });
    return true;
  }

  async listReactions(query: { matchId?: string | undefined; limit: number }): Promise<Reaction[]> {
    if (query.matchId !== undefined && !isObjectId(query.matchId)) return [];
    const filter = {
      expiresAt: { $gt: new Date() },
      ...(query.matchId ? { matchId: query.matchId } : {}),
    };
    const docs = await ReactionModel.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(query.limit)
      .lean<LeanReaction[]>();
    return docs.map(toReaction);
  }

  async createReaction(input: NewReaction): Promise<Reaction> {
    try {
      const doc = await ReactionModel.create({
        ...input,
        expiresAt: new Date(Date.now() + this.reactionTtlMs),
      });
      const reaction = toReaction(doc.toObject());
      this.emitLocal({ type: 'reaction', reaction });
      return reaction;
    } catch (err) {
      if (isDuplicateKey(err)) throw new ConflictError(DUPLICATE_REACTION);
      throw err;
    }
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async close(): Promise<void> {
    this.listeners.clear();
    await Promise.allSettled(this.streams.map((s) => s.close()));
    await mongoose.disconnect();
  }
}
