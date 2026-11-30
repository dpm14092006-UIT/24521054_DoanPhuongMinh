import mongoose from "mongoose";

const evidenceReelSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 140 },
  videoUrl: { type: String, trim: true, default: "" },
  tag: { type: String, required: true, enum: ["Himass", "TanVuu"] },
  fps: { type: Number, required: true, default: 60, min: 1, max: 240 },
  verticalRecoilDeg: { type: Number, required: true, min: 0, max: 360 },
  endorsements: { type: Number, default: 0, min: 0, validate: Number.isInteger },
  isDemo: { type: Boolean, default: false },
}, { timestamps: true });

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });

export const EvidenceReel = mongoose.model("EvidenceReel", evidenceReelSchema);
