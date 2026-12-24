import { DossierListSchema, DossierSchema, ReelListSchema, StreakSchema } from '@s3t/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { sampleDossiers } from '../data/sample';
import { toReel } from '../lib/dto';
import { type TokenVerifier, currentUser, requireAuth } from '../middleware/auth';
import { ReactionModel, ReelModel, StreakModel, isDuplicateKey } from '../models';

export function contentRouter(verify: TokenVerifier): Router {
  const router = Router();

  router.get('/dossiers', (_req, res) => {
    res.json(DossierListSchema.parse(sampleDossiers));
  });
  router.get('/dossiers/:id', (req, res) => {
    const { id } = z.object({ id: z.string().max(60) }).parse(req.params);
    const d = sampleDossiers.find((x) => x._id === id);
    if (!d) {
      res.status(404).json({ error: 'Không có hồ sơ này' });
      return;
    }
    res.json(DossierSchema.parse(d));
  });

  router.get('/reels', async (_req, res) => {
    const docs = await ReelModel.find().sort({ createdAt: -1 }).limit(20).lean();
    res.json(ReelListSchema.parse(docs.map(toReel)));
  });

  router.get('/streak/:team', async (req, res) => {
    const { team } = z.object({ team: z.string().max(60) }).parse(req.params);
    const s = await StreakModel.findOne({ team }).lean();
    if (!s) {
      res.status(404).json({ error: 'Chưa có dữ liệu đội này' });
      return;
    }
    const reactions = await ReactionModel.find({ team }).sort({ createdAt: -1 }).limit(20).lean();
    res.json(StreakSchema.parse({
      team: s.team, isSample: s.isSample, matches: s.matches, table: s.table,
      reactions: reactions.map((r) => ({ _id: r._id.toString(), author: r.author, text: r.text, createdAt: r.createdAt.toISOString() })),
    }));
  });

  router.post('/streak/:team/reactions', requireAuth(verify), async (req, res) => {
    const { team } = z.object({ team: z.string().max(60) }).parse(req.params);
    const body = z.object({ text: z.string().trim().min(1).max(200), clientRequestId: z.uuid() }).parse(req.body);
    const user = currentUser(res);
    if (!(await StreakModel.exists({ team }))) {
      res.status(404).json({ error: 'Chưa có dữ liệu đội này' });
      return;
    }
    try {
      const r = await ReactionModel.create({ team, ...body, authorUid: user.uid, author: user.name });
      res.status(201).json({ _id: r._id.toString(), author: r.author, text: r.text, createdAt: r.createdAt.toISOString() });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      res.status(200).json({ duplicate: true });
    }
  });
  return router;
}
