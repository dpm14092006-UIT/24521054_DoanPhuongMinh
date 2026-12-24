import { z } from 'zod';

const httpsUrl = z.url({ protocol: /^https$/, error: 'mediaUrl must be an https URL' });

export const CreatePostSchema = z.object({
  caption: z.string().trim().min(1, 'Caption is required').max(500, 'Max 500 characters'),
  mediaUrl: httpsUrl,
});

export const ObjectIdParamSchema = z.object({
  id: z.string().regex(/^[0-9a-f]{24}$/i, 'id must be a 24-character hex ObjectId'),
});

// Desired state, not a toggle: a retried request cannot flip the result back.
export const VerifyPostSchema = z.object({ verified: z.boolean() });

export const ListPostsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  before: z.iso.datetime().optional(),
});

export const CreateStorySchema = z.object({
  label: z.string().trim().min(1, 'Label is required').max(80, 'Max 80 characters'),
  mediaUrl: httpsUrl,
});
