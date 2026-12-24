import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import type { MediaStorage } from '../ports.js';
import type { MediaPurpose } from '../schemas/media.js';

// Cloudinary rejects signatures whose timestamp is older than one hour: TTL = 3600 s (slide 30).
export const SIGNATURE_TTL_SECONDS = 3600;
export const UPLOAD_ROOT = 'lab6-hw1';
const ALLOWED_FORMATS = 'jpg,png,webp';

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Layout: lab6-hw1/<uid>/posts/<uuid> and lab6-hw1/<uid>/stories/<uuid>.
export const purposeFolder = (uid: string, purpose: MediaPurpose) => `${UPLOAD_ROOT}/${uid}/${purpose === 'post' ? 'posts' : 'stories'}`;

export function createCloudinaryStorage(config: CloudinaryConfig): MediaStorage {
  // The secret is passed explicitly to api_sign_request and never leaves this process.
  cloudinary.config({ cloud_name: config.cloudName, api_key: config.apiKey, api_secret: config.apiSecret, secure: true });

  return {
    sign({ uid, purpose, nowMs }) {
      const timestamp = Math.floor(nowMs / 1000);
      // A fresh UUID per signature: the signature cannot overwrite an existing asset or be reused for another name.
      const params = { timestamp, public_id: `${purposeFolder(uid, purpose)}/${randomUUID()}`, allowed_formats: ALLOWED_FORMATS };
      const signature = cloudinary.utils.api_sign_request(params, config.apiSecret);
      return {
        uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/image/upload`,
        cloudName: config.cloudName,
        apiKey: config.apiKey,
        params,
        signature,
        ttl: SIGNATURE_TTL_SECONDS,
        expiresAt: new Date((timestamp + SIGNATURE_TTL_SECONDS) * 1000).toISOString(),
      };
    },

    // Accept only https images from our cloud, inside this user's folder for this purpose, with a UUID name.
    isOwnedUrl(url, uid, purpose) {
      const pattern = new RegExp(
        `^https://res\\.cloudinary\\.com/${escapeRegex(config.cloudName)}/image/upload/(?:v\\d+/)?` +
          `${escapeRegex(purposeFolder(uid, purpose))}/[0-9a-f-]{36}\\.(?:jpg|png|webp)$`,
      );
      return pattern.test(url);
    },

    async uploadBuffer(buffer, { uid, purpose }) {
      const result = await new Promise<{ secure_url: string }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { public_id: `${purposeFolder(uid, purpose)}/${randomUUID()}`, allowed_formats: ALLOWED_FORMATS.split(','), resource_type: 'image' },
          (error, res) => (error || !res ? reject(new Error(error?.message ?? 'Upload failed')) : resolve(res)),
        );
        stream.end(buffer);
      });
      return result.secure_url;
    },
  };
}
