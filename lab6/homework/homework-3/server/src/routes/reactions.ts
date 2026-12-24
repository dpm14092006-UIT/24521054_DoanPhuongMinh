// Post-match fan reaction stories: anyone can read, signed-in fans can post one per match.
import { Router, type RequestHandler } from 'express';
import { NotFoundError } from '../domain/errors.js';
import { toPublicReaction } from '../domain/reaction.js';
import { reactionInputSchema, reactionQuerySchema } from '../domain/schemas.js';
import { currentUser } from '../middleware/auth.js';
import type { Store } from '../store/types.js';

export function reactionsRouter(store: Store, guards: { auth: RequestHandler; writeLimit: RequestHandler }) {
  const router = Router();

  router.get('/', async (req, res) => {
    const query = reactionQuerySchema.parse(req.query);
    const reactions = await store.listReactions(query);
    res.json({ reactions: reactions.map(toPublicReaction) });
  });

  router.post('/', guards.writeLimit, guards.auth, async (req, res) => {
    const input = reactionInputSchema.parse(req.body);
    const user = currentUser(res);
    const match = await store.getMatch(input.matchId);
    if (!match) throw new NotFoundError('Match not found');
    const reaction = await store.createReaction({ ...input, authorUid: user.uid, authorName: user.name });
    res.status(201).json({ reaction: toPublicReaction(reaction) });
  });

  return router;
}
