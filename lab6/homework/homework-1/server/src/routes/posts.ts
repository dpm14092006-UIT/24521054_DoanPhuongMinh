import { Router } from 'express';
import { POSTS_CHANNEL, POST_INSERTED, POST_VERIFIED } from '../lib/channels.js';
import { toPostJson } from '../lib/serialize.js';
import { currentUser, optionalAuth, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { AppDeps } from '../ports.js';
import { CreatePostSchema, ListPostsQuerySchema, ObjectIdParamSchema, VerifyPostSchema } from '../schemas/post.js';
import { publishSafely } from './publish.js';

export function postsRouter(deps: AppDeps): Router {
  const router = Router();
  const auth = requireAuth(deps.verifyToken);

  // Newest first, cursor-paginated by createdAt (served by the { createdAt: -1 } index).
  router.get('/', optionalAuth(deps.verifyToken), async (req, res) => {
    const { limit, before } = ListPostsQuerySchema.parse(req.query);
    const posts = await deps.posts.listRecent({ limit, ...(before ? { before: new Date(before) } : {}) });
    res.json(posts.map((p) => toPostJson(p, req.user?.uid)));
  });

  router.post('/', auth, async (req, res) => {
    const user = currentUser(req);
    const { caption, mediaUrl } = CreatePostSchema.parse(req.body);
    // Only images this user uploaded through a signature we issued: no hot-linking foreign URLs.
    if (!deps.media.isOwnedUrl(mediaUrl, user.uid, 'post')) {
      throw new HttpError(400, 'mediaUrl must be an image you uploaded through /api/v2/media/sign');
    }
    const post = await deps.posts.create({ authorUid: user.uid, username: user.displayName, caption, mediaUrl });
    // Delta event: one new document, never the whole feed.
    await publishSafely(deps.realtime, POSTS_CHANNEL, POST_INSERTED, toPostJson(post));
    res.status(201).json(toPostJson(post, user.uid));
  });

  router.post('/:id/verify', auth, async (req, res) => {
    const user = currentUser(req);
    const { id } = ObjectIdParamSchema.parse(req.params);
    const { verified } = VerifyPostSchema.parse(req.body);
    const existing = await deps.posts.findById(id);
    if (!existing) throw new HttpError(404, 'Post not found');
    if (existing.authorUid === user.uid) throw new HttpError(403, 'You cannot verify your own evidence');
    const updated = await deps.posts.setVerified(id, user.uid, verified);
    if (!updated) throw new HttpError(404, 'Post not found');
    await publishSafely(deps.realtime, POSTS_CHANNEL, POST_VERIFIED, { _id: updated.id, verifyCount: updated.verifiedBy.length });
    res.json(toPostJson(updated, user.uid));
  });

  return router;
}
