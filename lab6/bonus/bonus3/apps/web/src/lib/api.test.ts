import { afterEach, describe, expect, it, vi } from 'vitest';
import { type FeedPost, addOptimisticPost } from '../types/post';
import { NetworkError, fetchPosts } from './api';

afterEach(() => vi.unstubAllGlobals());

const failure = (signal = new AbortController().signal) => fetchPosts(signal).then(() => null, (e: unknown) => e);

describe('phân biệt mất mạng với bị từ chối', () => {
  it.each([502, 503, 504])('HTTP %i là NetworkError (nên gửi lại)', async (status) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));
    expect(await failure()).toBeInstanceOf(NetworkError);
  });
  it.each([400, 401, 500])('HTTP %i không phải NetworkError', async (status) => {
    vi.stubGlobal('fetch', async () => new Response('{}', { status }));
    const err = await failure();
    expect(err).toBeInstanceOf(Error);
    expect(err).not.toBeInstanceOf(NetworkError);
  });
  it('fetch ném lỗi là NetworkError', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('Failed to fetch'); });
    expect(await failure()).toBeInstanceOf(NetworkError);
  });
  it('chủ động hủy request thì giữ nguyên lỗi gốc', async () => {
    const abort = new DOMException('aborted', 'AbortError');
    vi.stubGlobal('fetch', async () => { throw abort; });
    const controller = new AbortController();
    controller.abort();
    expect(await failure(controller.signal)).toBe(abort);
  });
});

describe('addOptimisticPost', () => {
  const post = (id: string, clientRequestId: string): FeedPost => ({
    _id: id, clientRequestId, authorUid: 'u', username: 'M', caption: 'c', mediaUrl: 'https://a.b/c.png', createdAt: '2026-12-24T10:00:00.000Z',
  });
  it('thêm bài tạm lên đầu', () => expect(addOptimisticPost([post('1', 'a')], post('t', 'b')).map((p) => p._id)).toEqual(['t', '1']));
  it('bài thật đã về trước thì bỏ bài tạm', () => expect(addOptimisticPost([post('1', 'a')], post('t', 'a')).map((p) => p._id)).toEqual(['1']));
});
