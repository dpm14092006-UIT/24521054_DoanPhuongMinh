import { CreatePostSchema, PostListSchema } from '@s3t/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { toPost } from '../lib/dto';
import { type TokenVerifier, currentUser, requireAuth } from '../middleware/auth';
import { PostModel, isDuplicateKey } from '../models';

export function postsRouter(verify: TokenVerifier, cloudName: string): Router {
  const router = Router();

  router.get('/', async (req, res) => {
    const { track } = z.object({ track: z.enum(['A', 'B']).optional() }).parse(req.query);
    const docs = await PostModel.find(track ? { track } : {}).sort({ createdAt: -1 }).limit(20).lean();
    res.json(PostListSchema.parse(docs.map(toPost)));
  });

  router.post('/', requireAuth(verify), async (req, res) => {
    const input = CreatePostSchema.parse(req.body);
    // Chỉ nhận ảnh nằm trong cloud của chính mình, không nhận link Cloudinary của người khác.
    if (!new URL(input.mediaUrl).pathname.startsWith(`/${cloudName}/`)) {
      res.status(400).json({ error: 'Ảnh không thuộc cloud của ứng dụng' });
      return;
    }
    const user = currentUser(res);
    try {
      const doc = await PostModel.create({ ...input, authorUid: user.uid, username: user.name });
      res.status(201).json(toPost(doc.toObject()));
    } catch (e) {
      // Bấm 2 lần / mạng gửi lại: trả bài đã có, không tạo dòng mới (slide 36).
      if (!isDuplicateKey(e)) throw e;
      const existing = await PostModel.findOne({ clientRequestId: input.clientRequestId }).lean();
      if (!existing || existing.authorUid !== user.uid) {
        res.status(409).json({ error: 'clientRequestId đã được dùng' });
        return;
      }
      res.status(200).json(toPost(existing));
    }
  });
  return router;
}
