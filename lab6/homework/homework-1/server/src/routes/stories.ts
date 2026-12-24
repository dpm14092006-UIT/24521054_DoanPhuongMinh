import { Router } from 'express';
import { STORIES_CHANNEL, STORY_INSERTED } from '../lib/channels.js';
import { toStoryJson } from '../lib/serialize.js';
import { currentUser, requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/errors.js';
import type { AppDeps } from '../ports.js';
import { CreateStorySchema } from '../schemas/post.js';
import { publishSafely } from './publish.js';

export const STORY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export function storiesRouter(deps: AppDeps): Router {
  const router = Router();
  const now = deps.now ?? (() => new Date());

  // The TTL monitor deletes expired stories about once a minute, so reads filter by expiresAt too.
  router.get('/', async (_req, res) => {
    const stories = await deps.stories.listActive(now());
    res.json(stories.map(toStoryJson));
  });

  router.post('/', requireAuth(deps.verifyToken), async (req, res) => {
    const user = currentUser(req);
    const { label, mediaUrl } = CreateStorySchema.parse(req.body);
    if (!deps.media.isOwnedUrl(mediaUrl, user.uid, 'story')) {
      throw new HttpError(400, 'mediaUrl must be an image you uploaded with purpose "story"');
    }
    const story = await deps.stories.create({
      authorUid: user.uid,
      username: user.displayName,
      label,
      mediaUrl,
      expiresAt: new Date(now().getTime() + STORY_LIFETIME_MS),
    });
    await publishSafely(deps.realtime, STORIES_CHANNEL, STORY_INSERTED, toStoryJson(story));
    res.status(201).json(toStoryJson(story));
  });

  return router;
}
