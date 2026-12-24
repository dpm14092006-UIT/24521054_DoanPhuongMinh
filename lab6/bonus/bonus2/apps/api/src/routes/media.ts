import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import { z } from 'zod';
import { verifyFirebaseToken } from '../middleware/auth';
import { rateLimit } from '../middleware/rateLimit';
import { ALLOWED_MIME, BadRequest, MAX_BYTES, avatarUpload, sniffImage } from '../middleware/imageGuard';

export const mediaRouter = Router();

const SignRequest = z.object({
  mimeType: z.enum(ALLOWED_MIME),
  size: z.number().int().positive().max(MAX_BYTES),
});

// Cấp "vé" upload: trình duyệt cầm chữ ký này gửi ảnh thẳng lên Cloudinary.
mediaRouter.post('/sign', verifyFirebaseToken, rateLimit('sign', 10), (req, res) => {
  SignRequest.parse(req.body);
  const params = {
    timestamp: Math.round(Date.now() / 1000),
    public_id: `evidence-feed/${req.user!.uid}/${randomUUID()}`,
    allowed_formats: 'jpg,png,webp',
  };
  const signature = cloudinary.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);
  res.json({
    uploadUrl: `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    fields: { ...params, signature, api_key: process.env.CLOUDINARY_API_KEY },
    ttl: 3600,
  });
});

// Ảnh đại diện nhỏ đi qua server: Multer giới hạn 5MB rồi soi magic bytes.
mediaRouter.post('/avatar', verifyFirebaseToken, avatarUpload, async (req, res) => {
  const mime = req.file && sniffImage(req.file.buffer);
  if (!req.file || !mime) throw new BadRequest('File không phải ảnh hợp lệ');
  const dataUri = `data:${mime};base64,${req.file.buffer.toString('base64')}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    folder: 'avatars',
    public_id: req.user!.uid,
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  });
  res.status(201).json({ avatarUrl: result.secure_url });
});
