import { Router } from 'express';
import { currentUser, requireAuth } from '../middleware/auth.js';
import { imageUpload, verifyMagicBytes } from '../middleware/upload.js';
import type { AppDeps } from '../ports.js';
import { SignRequestSchema, UploadFieldsSchema, type AllowedMime } from '../schemas/media.js';

export function mediaRouter(deps: AppDeps): Router {
  const router = Router();
  const auth = requireAuth(deps.verifyToken);
  const now = deps.now ?? (() => new Date());

  // POST /api/v2/media/sign: zero-trust token guard (401) + Zod body check (400) + 1-hour signature.
  // The browser then uploads straight to Cloudinary; file bytes never pass through this server.
  router.post('/sign', auth, (req, res) => {
    const { purpose } = SignRequestSchema.parse(req.body);
    const signed = deps.media.sign({ uid: currentUser(req).uid, purpose, nowMs: now().getTime() });
    res.set('Cache-Control', 'no-store').json(signed);
  });

  // Fallback for browsers or networks that cannot reach the CDN directly: Multer (memory) +
  // magic-byte check, then the server streams the buffer to storage.
  router.post('/upload', auth, imageUpload, verifyMagicBytes, async (req, res) => {
    const { purpose } = UploadFieldsSchema.parse(req.body ?? {});
    const file = req.file!;
    const mediaUrl = await deps.media.uploadBuffer(file.buffer, {
      uid: currentUser(req).uid,
      purpose,
      mimeType: file.mimetype as AllowedMime,
    });
    res.status(201).json({ mediaUrl });
  });

  return router;
}
