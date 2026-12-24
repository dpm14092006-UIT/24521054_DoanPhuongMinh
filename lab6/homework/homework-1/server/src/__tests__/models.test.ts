import { describe, expect, it } from 'vitest';
import { PostModel } from '../models/Post.js';
import { StoryModel } from '../models/Story.js';

describe('Mongoose schemas (v9, Mongoose 8 contract API)', () => {
  it('Post has timestamps and a { createdAt: -1 } index plus the author compound index', () => {
    expect(PostModel.schema.get('timestamps')).toBe(true);
    const indexes = PostModel.schema.indexes().map(([fields]) => fields);
    expect(indexes).toContainEqual({ createdAt: -1 });
    expect(indexes).toContainEqual({ authorUid: 1, createdAt: -1 });
  });

  it('Post validation rejects missing fields and non-https media', () => {
    const missing = new PostModel({}).validateSync();
    expect(Object.keys(missing?.errors ?? {}).sort()).toEqual(['authorUid', 'caption', 'mediaUrl', 'username']);
    const http = new PostModel({ authorUid: 'u', username: 'n', caption: 'c', mediaUrl: 'http://x/a.jpg' }).validateSync();
    expect(http?.errors['mediaUrl']).toBeDefined();
    const ok = new PostModel({ authorUid: 'u', username: 'n', caption: 'c', mediaUrl: 'https://x/a.jpg' }).validateSync();
    expect(ok).toBeUndefined();
  });

  it('Story expires through a TTL index on expiresAt', () => {
    const ttl = StoryModel.schema.indexes().find(([fields]) => 'expiresAt' in fields);
    expect(ttl?.[1]).toMatchObject({ expireAfterSeconds: 0 });
  });
});
