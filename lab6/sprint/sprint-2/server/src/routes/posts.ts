import { Router } from 'express';
import { z } from 'zod';
import { Post } from '../models/Post.js';
import { verifyFirebaseToken, type AuthedRequest } from '../middleware/auth.js';
import { getPusher } from '../pusher.js';
import { isOwnMedia } from '../validation.js';

export const postsRouter = Router();

postsRouter.get('/', async (_req, res) => {
  const docs = await Post.find().sort({ createdAt: -1 }).limit(20).lean();
  res.json(docs.map(toDto));
});

// Đọc env trong hàm (lúc request), không đọc lúc import
function createPostSchema() {
  const cdn = process.env.CDN_BASE_URL ?? '';
  return z.object({
    caption: z.string().min(1).max(500),
    mediaUrl: z.url().refine((u) => isOwnMedia(u, cdn), 'mediaUrl không thuộc CDN của app'),
  });
}

postsRouter.post('/', verifyFirebaseToken, async (req: AuthedRequest, res) => {
  const parsed = createPostSchema().safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues });
  const post = await Post.create({
    ...parsed.data,
    authorUid: req.user!.uid,
    // Feed công khai: không dùng nguyên địa chỉ email làm tên hiển thị.
    username: req.user!.name ?? req.user!.email?.split('@')[0] ?? 'anonymous',
  });
  const dto = toDto(post.toObject());
  await getPusher()?.trigger('posts', 'inserted', dto);
  res.status(201).json(dto);
});

// Khớp PostSchema phía client: _id string, createdAt ISO
function toDto(d: { _id: unknown; authorUid: string; username: string; caption: string; mediaUrl: string; createdAt?: Date }) {
  return {
    _id: String(d._id),
    authorUid: d.authorUid,
    username: d.username,
    caption: d.caption,
    mediaUrl: d.mediaUrl,
    createdAt: (d.createdAt ?? new Date()).toISOString(),
  };
}
