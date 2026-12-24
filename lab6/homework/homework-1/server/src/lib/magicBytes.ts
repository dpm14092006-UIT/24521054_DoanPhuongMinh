import type { AllowedMime } from '../schemas/media.js';

// File signatures of the allowed image types. A renamed .exe with Content-Type image/png fails here.
const SIGNATURES: Record<AllowedMime, (b: Buffer) => boolean> = {
  'image/jpeg': (b) => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  'image/webp': (b) => b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
};

export function sniffImageType(buffer: Buffer): AllowedMime | null {
  for (const [mime, test] of Object.entries(SIGNATURES) as Array<[AllowedMime, (b: Buffer) => boolean]>) {
    if (test(buffer)) return mime;
  }
  return null;
}

export function matchesDeclaredType(buffer: Buffer, declared: string): boolean {
  return sniffImageType(buffer) === declared;
}
