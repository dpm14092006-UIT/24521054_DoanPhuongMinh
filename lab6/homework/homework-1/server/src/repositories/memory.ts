import { randomBytes } from 'node:crypto';
import type { PostRecord, PostRepository, StoryRecord, StoryRepository } from '../ports.js';

// In-memory repositories with the same contract as the Mongo ones; used by the test suite.
const objectId = () => randomBytes(12).toString('hex');

export function createMemoryPosts(clock: () => Date = () => new Date()): PostRepository & { all(): PostRecord[] } {
  const rows: PostRecord[] = [];
  return {
    all: () => rows,
    async listRecent({ limit, before }) {
      return rows
        .filter((p) => !before || p.createdAt < before)
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
        .slice(0, limit)
        .map((p) => ({ ...p, verifiedBy: [...p.verifiedBy] }));
    },
    async create(input) {
      const row: PostRecord = { ...input, id: objectId(), verifiedBy: [], createdAt: clock() };
      rows.push(row);
      return { ...row };
    },
    async findById(id) {
      const row = rows.find((p) => p.id === id);
      return row ? { ...row, verifiedBy: [...row.verifiedBy] } : null;
    },
    async setVerified(id, uid, verified) {
      const row = rows.find((p) => p.id === id);
      if (!row) return null;
      const set = new Set(row.verifiedBy);
      if (verified) set.add(uid);
      else set.delete(uid);
      row.verifiedBy = [...set];
      return { ...row, verifiedBy: [...row.verifiedBy] };
    },
  };
}

export function createMemoryStories(clock: () => Date = () => new Date()): StoryRepository {
  const rows: StoryRecord[] = [];
  return {
    async listActive(now) {
      return rows.filter((s) => s.expiresAt > now).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    },
    async create(input) {
      const row: StoryRecord = { ...input, id: objectId(), createdAt: clock() };
      rows.push(row);
      return { ...row };
    },
  };
}
