import { z } from 'zod';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type AllowedMime = (typeof ALLOWED_MIME)[number];
export type MediaPurpose = 'post' | 'story';

// Response of POST /api/v2/media/sign (Cloudinary signed direct-upload parameters).
export const SignedUploadSchema = z.object({
  uploadUrl: z.url({ protocol: /^https$/ }),
  cloudName: z.string().min(1),
  apiKey: z.string().min(1),
  params: z.object({ timestamp: z.number().int(), public_id: z.string().min(1), allowed_formats: z.string().min(1) }),
  signature: z.string().regex(/^[0-9a-f]{40,64}$/),
  ttl: z.literal(3600),
  expiresAt: z.iso.datetime(),
});
export type SignedUpload = z.infer<typeof SignedUploadSchema>;

// What Cloudinary returns after a successful upload (only the field we keep).
export const CloudinaryUploadResultSchema = z.object({ secure_url: z.url({ protocol: /^https$/ }) });

// Form input, validated before any network call.
export const UploadFormSchema = z.object({
  caption: z.string().trim().min(1, 'Write a caption or label').max(500, 'Max 500 characters'),
  purpose: z.enum(['post', 'story']),
});
