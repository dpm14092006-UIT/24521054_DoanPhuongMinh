import { Router } from "express";
import mongoose from "mongoose";
import { Message } from "../models/Message.js";
import { verifyFirebaseToken } from "../middleware/verifyFirebaseToken.js";

const router = Router();
const allowedRooms = new Set(["telemetry", "community"]);

router.post("/", verifyFirebaseToken, async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ error: "MongoDB is not connected; chat messages cannot be stored" });
  }

  const { roomId, text } = req.body ?? {};
  if (!allowedRooms.has(roomId) || typeof text !== "string" || !text.trim() || text.trim().length > 2000) {
    return res.status(400).json({ error: "Choose a valid room and enter a message of 1–2000 characters" });
  }

  const message = await Message.create({
    roomId,
    text: text.trim(),
    senderUid: req.user.uid,
    senderName: String(req.user.name || "Community member").slice(0, 120),
    role: "user",
  });

  res.status(201).json({
    _id: message._id.toString(),
    roomId: message.roomId,
    text: message.text,
    senderUid: message.senderUid,
    senderName: message.senderName,
    role: message.role,
    createdAt: message.createdAt,
  });
});

export default router;
