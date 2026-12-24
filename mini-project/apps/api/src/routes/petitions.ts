import { PetitionSchema } from '@s3t/contracts';
import { Router } from 'express';
import { z } from 'zod';
import { type TokenVerifier, currentUser, requireAuth } from '../middleware/auth';
import { PetitionModel, SignatureModel, isDuplicateKey } from '../models';

const Params = z.object({ id: z.string().regex(/^[a-z0-9-]{3,60}$/) });

export function petitionsRouter(verify: TokenVerifier): Router {
  const router = Router();

  router.get('/:id', async (req, res) => {
    const { id } = Params.parse(req.params);
    const p = await PetitionModel.findById(id).lean();
    if (!p) {
      res.status(404).json({ error: 'Không có kiến nghị này' });
      return;
    }
    res.json(PetitionSchema.parse({ _id: p._id, title: p.title, count: p.count, goal: p.goal }));
  });

  router.post('/:id/sign', requireAuth(verify), async (req, res) => {
    const { id } = Params.parse(req.params);
    const { uid } = currentUser(res);
    if (!(await PetitionModel.exists({ _id: id }))) {
      res.status(404).json({ error: 'Không có kiến nghị này' });
      return;
    }
    let alreadySigned = false;
    try {
      await SignatureModel.create({ petitionId: id, uid });
    } catch (e) {
      if (!isDuplicateKey(e)) throw e;
      alreadySigned = true;
    }
    // $inc nguyên tử ở MongoDB: 100 người bấm cùng lúc vẫn đếm đủ 100 (không đọc-sửa-ghi ở Node).
    const p = alreadySigned
      ? await PetitionModel.findById(id).lean()
      : await PetitionModel.findByIdAndUpdate(id, { $inc: { count: 1 } }, { new: true }).lean();
    if (!p) throw new Error('Kiến nghị biến mất giữa chừng');
    res.status(alreadySigned ? 200 : 201).json({
      ...PetitionSchema.parse({ _id: p._id, title: p.title, count: p.count, goal: p.goal, signedByMe: true }),
      alreadySigned,
    });
  });
  return router;
}
