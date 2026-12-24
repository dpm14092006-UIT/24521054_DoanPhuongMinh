import { z } from 'zod';

export const PostSchema = z.object({
  _id: z.string(),
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
  clientRequestId: z.string(),
  moderation: z.enum(['verify', 'reject', 'restore']).optional(),
});
export type Post = z.infer<typeof PostSchema>;

export interface FeedPost extends Post {
  pending?: boolean;
  queued?: boolean;
  queueError?: string;
}

export const CaptionSchema = z.string().trim().min(1, 'Hãy nhập mô tả').max(500, 'Mô tả tối đa 500 ký tự');

export const MAX_BYTES = 5 * 1024 * 1024;
export const ImageSchema = z
  .instanceof(File, { message: 'Hãy chọn một ảnh' })
  .refine((f) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type), 'Chỉ nhận JPEG, PNG, WebP')
  .refine((f) => f.size <= MAX_BYTES, 'Ảnh vượt quá 5MB');

// Thêm bài vào đầu feed; nếu đã có (cùng _id hoặc cùng lần gửi) thì thay thế, không nhân đôi.
export function mergePost(posts: FeedPost[], incoming: FeedPost): FeedPost[] {
  const same = (p: FeedPost) => p._id === incoming._id || p.clientRequestId === incoming.clientRequestId;
  return posts.some(same) ? posts.map((p) => (same(p) ? incoming : p)) : [incoming, ...posts];
}

export function addOptimisticPost(posts: FeedPost[], temp: FeedPost): FeedPost[] {
  return posts.some((p) => p.clientRequestId === temp.clientRequestId) ? posts : [temp, ...posts];
}
