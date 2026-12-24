import { z } from 'zod';

// Runtime boundary for every post that enters the app (REST or Pusher). Matches the server's toPostJson.
export const PostSchema = z.object({
  _id: z.string().min(1),
  authorUid: z.string().min(1),
  username: z.string().min(1),
  caption: z.string(),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
  verifyCount: z.number().int().nonnegative().default(0),
  verifiedByMe: z.boolean().default(false),
});
export type Post = z.infer<typeof PostSchema>;

export const PostListSchema = z.array(PostSchema);

// Pusher "verified" delta: only the id and the new count.
export const VerifyEventSchema = z.object({ _id: z.string().min(1), verifyCount: z.number().int().nonnegative() });
export type VerifyEvent = z.infer<typeof VerifyEventSchema>;

// A post shown before the server confirmed it (optimistic UI).
export interface PendingPost extends Post {
  pending: true;
  progress: number;
}
export type FeedItem = Post | PendingPost;

export const isPending = (item: FeedItem): item is PendingPost => 'pending' in item && item.pending;
