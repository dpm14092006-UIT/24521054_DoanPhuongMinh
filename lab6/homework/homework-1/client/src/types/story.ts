import { z } from 'zod';

export const StorySchema = z.object({
  _id: z.string().min(1),
  username: z.string().min(1),
  label: z.string().min(1),
  mediaUrl: z.url(),
  createdAt: z.iso.datetime(),
  expiresAt: z.iso.datetime(),
});
export type Story = z.infer<typeof StorySchema>;
export const StoryListSchema = z.array(StorySchema);
