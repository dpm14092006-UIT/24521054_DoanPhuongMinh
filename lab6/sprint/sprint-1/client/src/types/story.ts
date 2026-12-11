import { z } from 'zod';

export const StorySchema = z.object({
  _id: z.string(),
  playerName: z.string(),
  thumbnailUrl: z.string().url(),
  note: z.string(),
});
export type Story = z.infer<typeof StorySchema>;
