import { Router } from 'express';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { EvidenceReel } from '../models/EvidenceReel.js';
import { AppealSignature } from '../models/AppealSignature.js';

const router = Router();

// voterHash = SHA-256(ip + mã người ký). Slide 30 dùng req.user.uid (Firebase),
// nhưng Firebase thuộc HW3, nên ở HW1 trình duyệt gửi mã ẩn danh qua header X-Voter-Id.
function getVoterHash(req) {
  const voterId = req.get('x-voter-id');
  if (!voterId) return null;
  return crypto.createHash('sha256').update(`${req.ip}:${voterId}`).digest('hex');
}

// GET /api/v2/reels -> toàn bộ clip, kèm cờ endorsedByMe cho người đang xem
router.get('/api/v2/reels', async (req, res) => {
  const reels = await EvidenceReel.find().sort({ createdAt: -1 }).lean();

  const voterHash = getVoterHash(req);
  const signed = voterHash
    ? await AppealSignature.find({ voterHash }).select('reelId').lean()
    : [];
  const signedIds = new Set(signed.map((s) => s.reelId.toString()));

  res.json(reels.map((r) => ({ ...r, endorsedByMe: signedIds.has(r._id.toString()) })));
});

// Ký tên ủng hộ — idempotent: ký lại trả 409, bộ đếm không tăng
async function endorseReel(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ error: 'Invalid reel id' });
  }

  const voterHash = getVoterHash(req);
  if (!voterHash) {
    return res.status(400).json({ error: 'Missing X-Voter-Id header' });
  }

  const exists = await EvidenceReel.exists({ _id: id });
  if (!exists) {
    return res.status(404).json({ error: 'Reel not found' });
  }

  // Bước 1: thử tạo chữ ký. Trùng => MongoDB ném lỗi code 11000
  try {
    await AppealSignature.create({ reelId: id, voterHash });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Already endorsed', alreadyEndorsed: true });
    }
    throw err; // lỗi khác: Express 5 tự chuyển xuống error handler
  }

  // Bước 2: tạo chữ ký thành công mới tăng bộ đếm bằng $inc (atomic)
  const updated = await EvidenceReel.findByIdAndUpdate(
    id,
    { $inc: { endorsements: 1 } },
    { new: true, runValidators: true }
  ).lean();

  res.status(200).json({ ...updated, endorsedByMe: true });
}

// Slide 30: POST /signatures, slide 19: PATCH /endorse -> hỗ trợ cả hai
router.post('/api/v2/reels/:id/signatures', endorseReel);
router.patch('/api/v2/reels/:id/endorse', endorseReel);

export default router;
