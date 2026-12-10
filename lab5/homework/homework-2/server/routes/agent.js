import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { AppealDraft } from '../models/AppealDraft.js';
import { CASE_EVENTS, compareWithBan } from '../lib/caseTimeline.js';
import { sanitizeText, looksLikeInjection } from '../lib/sanitize.js';

const router = Router();

// Tìm clip theo id; trả null nếu id sai định dạng hoặc không có
async function findReel(id) {
  if (!mongoose.isValidObjectId(id)) return null;
  return EvidenceReel.findById(id).lean();
}

// GET /api/v2/reels/:id/telemetry -> số liệu cho tool queryEvidenceTelemetry
router.get('/api/v2/reels/:id/telemetry', async (req, res) => {
  const reel = await findReel(req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  res.json({
    reelId: reel._id,
    player: reel.player,
    serverZone: reel.serverZone,
    fps: reel.fps,
    fpsStable: reel.fps >= 59.4,
    verticalRecoilDeg: reel.verticalRecoilDeg,
    syncOffsetMs: reel.syncOffsetMs,
    simulated: true, // số liệu mô phỏng, không phải đo thật
  });
});

// GET /api/v2/reels/:id/ban-timeline -> dữ liệu cho tool compareBanTimeline
router.get('/api/v2/reels/:id/ban-timeline', async (req, res) => {
  const reel = await findReel(req.params.id);
  if (!reel) return res.status(404).json({ error: 'Reel not found' });

  res.json({
    reelId: reel._id,
    player: reel.player,
    recordedAt: reel.recordedAt,
    syncOffsetMs: reel.syncOffsetMs,
    officialEvents: CASE_EVENTS,
    ...compareWithBan(reel.recordedAt),
  });
});

// Schema kiểm tra dữ liệu gửi lên (server KHÔNG tin frontend hay agent)
const appealBody = z
  .object({
    reelId: z.string().regex(/^[a-f0-9]{24}$/i),
    message: z.string().min(20).max(500),
    verifiedData: z
      .object({
        fps: z.number().min(0).max(240),
        verticalRecoilDeg: z.number().min(0).max(90),
        syncOffsetMs: z.number().min(0).max(5000),
      })
      .strict(),
    source: z.enum(['human', 'agent']),
  })
  .strict();

// POST /api/v2/appeals -> lưu bản nháp kháng nghị (chỉ staged, không gửi đi)
router.post('/api/v2/appeals', async (req, res) => {
  const parsed = appealBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid appeal', issues: parsed.error.issues });
  }
  const { reelId, message, verifiedData, source } = parsed.data;

  // Kiểm tra injection trên chữ GỐC, trước khi làm sạch
  if (looksLikeInjection(message)) {
    return res.status(422).json({ error: 'Message rejected: possible prompt injection' });
  }

  const exists = await EvidenceReel.exists({ _id: reelId });
  if (!exists) return res.status(404).json({ error: 'Reel not found' });

  const draft = await AppealDraft.create({
    reelId,
    message: sanitizeText(message),
    verifiedData,
    source,
  });
  res.status(201).json(draft);
});

export default router;
