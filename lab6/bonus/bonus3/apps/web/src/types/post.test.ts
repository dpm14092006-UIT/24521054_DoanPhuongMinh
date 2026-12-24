import { describe, expect, it } from 'vitest';
import { type FeedPost, PostSchema, mergePost } from './post';

const post = (id: string, req: string, pending = false): FeedPost => ({
  _id: id, authorUid: 'u', username: 'Minh', caption: 'c', mediaUrl: 'https://a.b/c.png',
  createdAt: '2026-12-24T10:00:00.000Z', clientRequestId: req, pending,
});

describe('mergePost', () => {
  it('thêm bài mới lên đầu', () => {
    expect(mergePost([post('1', 'a')], post('2', 'b')).map((p) => p._id)).toEqual(['2', '1']);
  });
  it('Pusher gửi trùng _id thì không nhân đôi', () => {
    expect(mergePost([post('1', 'a')], post('1', 'a'))).toHaveLength(1);
  });
  it('bài thật thay thế bài optimistic', () => {
    const out = mergePost([post('temp', 'a', true)], post('99', 'a'));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ _id: '99', pending: false });
  });
});

it('PostSchema loại dữ liệu thiếu trường', () => {
  expect(PostSchema.safeParse({ _id: '1' }).success).toBe(false);
});
