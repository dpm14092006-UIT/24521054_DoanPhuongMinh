import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];

// One signing route serves feed posts and 24-hour stories; the purpose picks the storage folder.
export const MEDIA_PURPOSES = ['post', 'story'] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSES)[number];

// POST /api/v2/media/sign body: metadata only, never the file bytes.
export const SignRequestSchema = z.object({
  mimeType: z.enum(ALLOWED_MIME, { error: 'Only image/jpeg, image/png or image/webp' }),
  size: z.number().int().positive().max(MAX_UPLOAD_BYTES, { error: 'File must be 5 MB or smaller' }),
  purpose: z.enum(MEDIA_PURPOSES).default('post'),
});

export const UploadFieldsSchema = z.object({ purpose: z.enum(MEDIA_PURPOSES).default('post') });
