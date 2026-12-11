import mongoose from 'mongoose';
import { ROOM_IDS } from '../lib/rooms.js';

// 1 tin nhắn chat. senderUid/senderName lấy từ token Firebase, KHÔNG lấy từ body
const messageSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, enum: ROOM_IDS },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 1000 },
    senderUid: { type: String, required: true },
    senderName: { type: String, required: true, maxlength: 100 },
    role: { type: String, enum: ['user', 'agent'], default: 'user' },
  },
  { timestamps: true }
);

// Lấy tin mới nhất của 1 phòng nhanh hơn
messageSchema.index({ roomId: 1, createdAt: -1 });

export const Message = mongoose.model('Message', messageSchema);
