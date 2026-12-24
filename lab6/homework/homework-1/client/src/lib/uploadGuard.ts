import { ALLOWED_MIME, MAX_UPLOAD_BYTES, type AllowedMime } from '../types/upload';

export type GuardResult = { ok: true; mimeType: AllowedMime } | { ok: false; message: string };

// Client tier of the two-tier guard: 5 MB ceiling and MIME allowlist before a signature is requested.
// The server repeats both checks; this one only saves a round trip.
export function checkUploadFile(file: File | null | undefined): GuardResult {
  if (!file) return { ok: false, message: 'Choose an image to upload.' };
  if (!(ALLOWED_MIME as readonly string[]).includes(file.type)) {
    return { ok: false, message: 'Only JPEG, PNG or WebP images are allowed.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, message: 'The image must be 5 MB or smaller.' };
  if (file.size === 0) return { ok: false, message: 'The file is empty.' };
  return { ok: true, mimeType: file.type as AllowedMime };
}
