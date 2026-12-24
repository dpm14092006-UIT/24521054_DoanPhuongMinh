import { describe, expect, it } from 'vitest';
import { feedReducer, initialFeed } from '../lib/feedState';
import type { PendingPost } from '../types/post';
import { makePost } from './testUtils';

const pending = (over: Partial<PendingPost> = {}): PendingPost => ({ ...makePost({ _id: 'temp-1', authorUid: 'uid-alice' }), pending: true, progress: 0, ...over });

describe('feedReducer (delta sync + optimistic UI)', () => {
  it('ignores a Pusher insert whose _id is already in the feed', () => {
    const post = makePost();
    const s1 = feedReducer(initialFeed, { type: 'inserted', post });
    const s2 = feedReducer(s1, { type: 'inserted', post });
    expect(s2).toBe(s1);
    expect(s2.items).toHaveLength(1);
  });

  it('puts new realtime posts on top', () => {
    const s = [makePost({ _id: '1' }), makePost({ _id: '2' })].reduce((st, post) => feedReducer(st, { type: 'inserted', post }), initialFeed);
    expect(s.items.map((p) => p._id)).toEqual(['2', '1']);
  });

  it('replaces the optimistic card with the server copy when the HTTP response wins', () => {
    let s = feedReducer(initialFeed, { type: 'optimistic', post: pending() });
    s = feedReducer(s, { type: 'progress', tempId: 'temp-1', progress: 40 });
    expect(s.items[0]).toMatchObject({ progress: 40 });
    s = feedReducer(s, { type: 'confirmed', tempId: 'temp-1', post: makePost({ _id: 'real' }) });
    expect(s.items.map((p) => p._id)).toEqual(['real']);
  });

  it('keeps exactly one card when the Pusher event arrives before the HTTP response (race)', () => {
    let s = feedReducer(initialFeed, { type: 'optimistic', post: pending() });
    s = feedReducer(s, { type: 'inserted', post: makePost({ _id: 'real' }) });
    expect(s.items).toHaveLength(2);
    s = feedReducer(s, { type: 'confirmed', tempId: 'temp-1', post: makePost({ _id: 'real', verifiedByMe: false }) });
    expect(s.items.map((p) => p._id)).toEqual(['real']);
  });

  it('removes the optimistic card when the upload fails', () => {
    const s = feedReducer(feedReducer(initialFeed, { type: 'optimistic', post: pending() }), { type: 'failed', tempId: 'temp-1' });
    expect(s.items).toEqual([]);
  });

  it('loaded merges with posts that arrived during the first GET and sorts newest first', () => {
    let s = feedReducer(initialFeed, { type: 'inserted', post: makePost({ _id: 'live', createdAt: '2026-12-19T10:00:00.000Z' }) });
    s = feedReducer(s, {
      type: 'loaded',
      posts: [makePost({ _id: 'old', createdAt: '2026-12-18T10:00:00.000Z' }), makePost({ _id: 'live', createdAt: '2026-12-19T10:00:00.000Z' })],
    });
    expect(s.items.map((p) => p._id)).toEqual(['live', 'old']);
  });

  it('applies a verified count delta and my own verify result', () => {
    let s = feedReducer(initialFeed, { type: 'inserted', post: makePost({ _id: 'p' }) });
    s = feedReducer(s, { type: 'verified', event: { _id: 'p', verifyCount: 3 } });
    expect(s.items[0]?.verifyCount).toBe(3);
    s = feedReducer(s, { type: 'verifiedByMe', post: makePost({ _id: 'p', verifyCount: 4, verifiedByMe: true }) });
    expect(s.items[0]).toMatchObject({ verifyCount: 4, verifiedByMe: true });
    // A delta for an unknown post changes nothing.
    expect(feedReducer(s, { type: 'verified', event: { _id: 'zzz', verifyCount: 9 } }).items).toEqual(s.items);
  });
});
