import { SignRequestSchema, type SignResponse, SignResponseSchema } from '@s3t/contracts';
import { v2 as cloudinary } from 'cloudinary';
import { Router } from 'express';
import { type TokenVerifier, currentUser, requireAuth } from '../middleware/auth';
import { signLimiter } from '../middleware/security';

export interface CloudinaryConfig { cloudName: string; apiKey: string; apiSecret: string }

/**
 * POST /api/v2/media/sign — chỉ trả CHỮ KÝ (slide 30). File đi thẳng từ trình duyệt lên Cloudinary,
 * server không bao giờ nhận byte nào của ảnh. API secret không rời khỏi server.
 */
export function mediaRouter(verify: TokenVerifier, cfg: CloudinaryConfig): Router {
  const router = Router();
  router.post('/sign', signLimiter, requireAuth(verify), (req, res) => {
    const { mimeType } = SignRequestSchema.parse(req.body);
    const user = currentUser(res);
    const timestamp = Math.round(Date.now() / 1000);
    const folder = `s3t-pulse/${user.uid}`;
    const allowedFormats = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg,jpeg';
    const signature = cloudinary.utils.api_sign_request({ timestamp, folder, allowed_formats: allowedFormats }, cfg.apiSecret);
    const body: SignResponse = SignResponseSchema.parse({
      signature, timestamp, folder, allowedFormats, apiKey: cfg.apiKey, cloudName: cfg.cloudName, ttl: 3600,
    });
    res.json(body);
  });
  return router;
}
