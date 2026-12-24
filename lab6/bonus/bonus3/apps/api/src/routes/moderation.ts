import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { db } from '../db';
import { verifyFirebaseToken } from '../middleware/auth';
import { requireRole } from '../middleware/requireRole';
import { Post } from '../models/Post';

export const moderationRouter = Router();
moderationRouter.use(verifyFirebaseToken, requireRole('moderator'));

const Params = z.object({ postId: z.string().refine(isValidObjectId, 'postId không hợp lệ') });
const Body = z.object({
  action: z.enum(['verify', 'reject', 'restore']),
  reason: z.string().trim().min(3).max(300),
});

moderationRouter.post('/:postId', async (req, res) => {
  const { postId } = Params.parse(req.params);
  const { action, reason } = Body.parse(req.body);
  if (!(await Post.exists({ _id: postId }))) {
    res.status(404).json({ error: 'Không tìm thấy bài' });
    return;
  }
  await db().$executeRaw`
    INSERT INTO moderation_logs (target_id, actor_id, action, reason)
    VALUES (${postId}, ${req.user!.uid}, ${action}, ${reason})`;
  await Post.updateOne({ _id: postId }, { moderation: action });
  res.status(201).json({ ok: true });
});

moderationRouter.get('/:postId/logs', async (req, res) => {
  const { postId } = Params.parse(req.params);
  const logs = await db().moderationLog.findMany({
    where: { targetId: postId },
    orderBy: { actionTimestamp: 'desc' },
    take: 50,
    include: { actor: { select: { displayName: true } } },
  });
  res.json(logs.map((l) => ({ ...l, id: String(l.id) })));
});
