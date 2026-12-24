import { Router } from 'express';
import { z } from 'zod';
import { verifyFirebaseToken } from '../middleware/auth';
import { Post } from '../models/Post';
import { verifyUploadedImage } from '../security/verifyUploadedImage';

export const postsRouter = Router();

const CreatePost = z.object({
  caption: z.string().trim().min(1).max(500),
  mediaUrl: z.url(),
  clientRequestId: z.uuid(),
});

postsRouter.get('/', async (_req, res) => {
  res.json(await Post.find({ moderation: { $ne: 'reject' } }).sort({ createdAt: -1 }).limit(20).lean());
});

postsRouter.post('/', verifyFirebaseToken, async (req, res) => {
  const body = CreatePost.parse(req.body);
  const user = req.user!;

  // Chỉ nhận ảnh nằm trong đúng thư mục Cloudinary của chính người này.
  const url = new URL(body.mediaUrl);
  const okPath = url.pathname.startsWith(`/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`);
  if (url.origin !== 'https://res.cloudinary.com' || !okPath || !url.pathname.includes(`/evidence-feed/${user.uid}/`)) {
    res.status(400).json({ error: 'mediaUrl không thuộc kho ảnh của bạn' });
    return;
  }

  const key = { authorUid: user.uid, clientRequestId: body.clientRequestId };
  const existing = await Post.findOne(key).lean();
  if (existing) {
    res.status(200).json(existing); // bấm gửi 2 lần vẫn chỉ có 1 bài
    return;
  }
  await verifyUploadedImage(body.mediaUrl);
  let post;
  try {
    post = (await Post.create({ ...key, username: user.name, caption: body.caption, mediaUrl: body.mediaUrl })).toJSON();
  } catch (err) {
    // 11000 = unique index chặn trùng khi 2 yêu cầu tới cùng lúc
    if ((err as { code?: number }).code !== 11000) throw err;
    res.status(200).json(await Post.findOne(key).lean());
    return;
  }
  res.status(201).json(post);
});
