import { Router } from 'express';
import { z } from 'zod';
import { Message } from '../models/Message.js';
import { ROOMS, ROOM_IDS } from '../lib/rooms.js';
import { verifyFirebaseToken } from '../middleware/verifyFirebaseToken.js';
import { sanitizeText } from '../lib/sanitize.js';

const router = Router();

router.get('/api/v2/rooms', (req, res) => res.json(ROOMS));

// 50 tin gần nhất của 1 phòng (đọc công khai)
router.get('/api/v2/rooms/:roomId/messages', async (req, res) => {
  const { roomId } = req.params;
  if (!ROOM_IDS.includes(roomId)) return res.status(404).json({ error: 'Room not found' });

  const latest = await Message.find({ roomId }).sort({ createdAt: -1 }).limit(50).lean();
  res.json(latest.reverse()); // trả về cũ -> mới để hiển thị từ trên xuống
});

const messageBody = z.object({ text: z.string().min(1).max(1000) }).strict();

// Gửi tin: BẮT BUỘC có token. Người gửi lấy từ token, không tin body.
router.post('/api/v2/rooms/:roomId/messages', verifyFirebaseToken, async (req, res) => {
  const { roomId } = req.params;
  if (!ROOM_IDS.includes(roomId)) return res.status(404).json({ error: 'Room not found' });

  const parsed = messageBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid message' });

  const text = sanitizeText(parsed.data.text, 1000);
  if (!text) return res.status(400).json({ error: 'Empty message' });

  const message = await Message.create({
    roomId,
    text,
    senderUid: req.user.uid,
    senderName: (req.user.name || req.user.email || 'Ẩn danh').slice(0, 100),
  });
  // Không gọi Pusher ở đây: change stream sẽ thấy bản ghi mới và phát đi
  res.status(201).json(message);
});

export default router;
