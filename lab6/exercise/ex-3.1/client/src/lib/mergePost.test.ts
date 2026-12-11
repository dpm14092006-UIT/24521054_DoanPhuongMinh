import { describe, it, expect } from 'vitest';
import { mergePost } from './mergePost';

const p = {
  _id: '1', authorUid: 'u', username: 'a', caption: 'c',
  mediaUrl: 'https://x.com/a.jpg', createdAt: new Date().toISOString(),
};

describe('mergePost', () => {
  it('không thêm bài trùng _id', () => {
    expect(mergePost([p], p)).toHaveLength(1);
  });
  it('bài mới nằm đầu', () => {
    expect(mergePost([p], { ...p, _id: '2' })[0]._id).toBe('2');
  });
});
