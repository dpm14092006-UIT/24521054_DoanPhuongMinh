import mongoose from 'mongoose';

// Mỗi document = 1 clip bằng chứng (handcam POV) trong feed
const evidenceReelSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    player: { type: String, required: true, enum: ['Himass', 'TanVuu'] },
    stage: { type: String, required: true, trim: true },
    serverZone: { type: String, enum: ['AS', 'KR', 'SEA'], default: 'AS' },
    videoUrl: { type: String, required: true },
    caseNote: { type: String, default: '' },
    recordedAt: { type: Date, required: true }, // HW2: thời điểm quay clip (mô phỏng)
    // Telemetry hiển thị trên HUD (số liệu MÔ PHỎNG)
    fps: { type: Number, required: true, default: 60 },
    verticalRecoilDeg: { type: Number, required: true },
    syncOffsetMs: { type: Number, required: true, default: 0 },
    // Bộ đếm chữ ký: là số, không phải chuỗi
    endorsements: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true }
);

evidenceReelSchema.index({ createdAt: -1, endorsements: -1 });

export const EvidenceReel = mongoose.model('EvidenceReel', evidenceReelSchema);
