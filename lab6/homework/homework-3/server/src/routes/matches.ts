// Match results: public read, admin-only writes. POST honours an Idempotency-Key header
// so a double-tapped "Save" or a retried request never records the same result twice.
import { Router, type RequestHandler } from 'express';
import { NotFoundError } from '../domain/errors.js';
import {
  idempotencyKeySchema,
  idParamSchema,
  matchInputSchema,
  matchPatchSchema,
} from '../domain/schemas.js';
import type { MatchResult } from '../domain/types.js';
import type { Store } from '../store/types.js';

export function toMatchJson(m: MatchResult) {
  return {
    id: m.id,
    matchday: m.matchday,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    homeGoals: m.homeGoals,
    awayGoals: m.awayGoals,
    playedAt: m.playedAt.toISOString(),
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

export function matchesRouter(store: Store, guards: { auth: RequestHandler; admin: RequestHandler; writeLimit: RequestHandler }) {
  const router = Router();

  router.get('/', async (_req, res) => {
    const matches = await store.listMatches();
    matches.sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime() || b.matchday - a.matchday);
    res.json({ matches: matches.map(toMatchJson) });
  });

  router.post('/', guards.writeLimit, guards.auth, guards.admin, async (req, res) => {
    const input = matchInputSchema.parse(req.body);
    const rawKey = req.get('idempotency-key');
    const key = rawKey === undefined ? undefined : idempotencyKeySchema.parse(rawKey);
    const { match, created } = await store.createMatch(input, key);
    if (!created) res.set('Idempotent-Replayed', 'true');
    res.status(created ? 201 : 200).json({ match: toMatchJson(match) });
  });

  router.patch('/:id', guards.writeLimit, guards.auth, guards.admin, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const patch = matchPatchSchema.parse(req.body);
    const match = await store.updateMatch(id, patch);
    if (!match) throw new NotFoundError('Match not found');
    res.json({ match: toMatchJson(match) });
  });

  router.delete('/:id', guards.writeLimit, guards.auth, guards.admin, async (req, res) => {
    const { id } = idParamSchema.parse(req.params);
    const deleted = await store.deleteMatch(id);
    if (!deleted) throw new NotFoundError('Match not found');
    res.status(204).end();
  });

  return router;
}
