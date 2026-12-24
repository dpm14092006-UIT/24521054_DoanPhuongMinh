import { CreatePostSchema, PostListSchema, PostRefSchema, UpdatePostSchema } from '@s3t/contracts';
import { type Response, Router } from 'express';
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

  // Điều kiện authorUid nằm ngay trong truy vấn: kiểm tra quyền và ghi là một thao tác.
  const refuse = async (res: Response, _id: string) => {
    if (await PostModel.exists({ _id })) res.status(403).json({ error: 'Chỉ tác giả được sửa hoặc xoá bài này' });
    else res.status(404).json({ error: 'Không có bài này' });
  };

  router.patch('/:id', requireAuth(verify), async (req, res) => {
    const { _id } = PostRefSchema.parse({ _id: req.params.id });
    const change = UpdatePostSchema.parse(req.body);
    const doc = await PostModel.findOneAndUpdate({ _id, authorUid: currentUser(res).uid }, { $set: change }, { new: true }).lean();
    if (!doc) return refuse(res, _id);
    res.json(toPost(doc));
  });

  router.delete('/:id', requireAuth(verify), async (req, res) => {
    const { _id } = PostRefSchema.parse({ _id: req.params.id });
    const doc = await PostModel.findOneAndDelete({ _id, authorUid: currentUser(res).uid }).lean();
    if (!doc) return refuse(res, _id);
    res.status(204).end();
  });
  return router;
}
