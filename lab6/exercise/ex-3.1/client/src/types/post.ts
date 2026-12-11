import { z } from 'zod';

export const PostSchema = z.object({
  _id: z.string(),
  authorUid: z.string(),
  username: z.string(),
  caption: z.string(),
  mediaUrl: z.string().url(),
  createdAt: z.string().datetime(),
});
export type Post = z.infer<typeof PostSchema>;
