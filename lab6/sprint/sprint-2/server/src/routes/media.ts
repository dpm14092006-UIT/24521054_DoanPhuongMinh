import { Router } from 'express';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';
import { verifyFirebaseToken, type AuthedRequest } from '../middleware/auth.js';

const router = Router();
const s3 = new S3Client({
  region: 'auto',
  endpoint: process.env.R2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

const SignSchema = z.object({
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  size: z.number().max(5 * 1024 * 1024),
});

// Express 5: handler async không cần try/catch
router.post('/sign', verifyFirebaseToken, async (req: AuthedRequest, res) => {
  const parsed = SignSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
  const { mimeType } = parsed.data;
  const key = `evidence/${req.user!.uid}/${Date.now()}.${mimeType.split('/')[1]}`;
  const cmd = new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, ContentType: mimeType });
  const uploadUrl = await getSignedUrl(s3, cmd, { expiresIn: 120 });
  res.json({ uploadUrl, publicUrl: `${process.env.CDN_BASE_URL}/${key}` });
});

export default router;
