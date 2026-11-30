import mongoose from "mongoose";

const messageSchema = new mongoose.Schema({
  roomId: { type: String, required: true, enum: ["telemetry", "community"], trim: true },
  senderUid: { type: String, required: true, trim: true, maxlength: 128 },
  senderName: { type: String, required: true, trim: true, maxlength: 120 },
  role: { type: String, enum: ["user", "admin"], default: "user" },
  text: { type: String, required: true, trim: true, maxlength: 2000 },
}, { timestamps: true });

messageSchema.index({ roomId: 1, createdAt: -1 });

export const Message = mongoose.model("Message", messageSchema);
