// Maps raw MongoDB change-stream events to StoreEvents (pure, unit-tested).
import type { Mood } from '../domain/schemas.js';
import type { StoreEvent } from './types.js';

export interface RawChange {
  operationType: string;
  documentKey?: { _id?: unknown };
  fullDocument?: Record<string, unknown> | null;
}

const MATCH_OPS = new Set(['insert', 'update', 'delete', 'replace']);

function idOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value !== null && typeof value === 'object' && 'toHexString' in value) {
    const hex = (value as { toHexString: () => string }).toHexString();
    return hex;
  }
  return String(value);
}

export function matchChangeToEvent(change: RawChange): StoreEvent | null {
  if (!MATCH_OPS.has(change.operationType)) return null;
  return {
    type: 'matches',
    op: change.operationType as 'insert' | 'update' | 'delete' | 'replace',
    id: idOf(change.documentKey?._id),
  };
}

export function reactionChangeToEvent(change: RawChange): StoreEvent | null {
  const doc = change.fullDocument;
  if (change.operationType !== 'insert' || !doc) return null;
  const createdAt = doc.createdAt instanceof Date ? doc.createdAt : new Date(String(doc.createdAt));
  const expiresAt = doc.expiresAt instanceof Date ? doc.expiresAt : new Date(String(doc.expiresAt));
  return {
    type: 'reaction',
    reaction: {
      id: idOf(doc._id),
      matchId: idOf(doc.matchId),
      authorUid: String(doc.authorUid),
      authorName: String(doc.authorName),
      mood: String(doc.mood) as Mood,
      text: String(doc.text),
      createdAt,
      expiresAt,
    },
  };
}
