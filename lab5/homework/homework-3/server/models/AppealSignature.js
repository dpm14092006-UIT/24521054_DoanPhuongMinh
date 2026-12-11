import mongoose from 'mongoose';

// Mỗi document = 1 chữ ký của 1 người cho 1 clip
const appealSignatureSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    voterHash: { type: String, required: true },
  },
  { timestamps: true }
);

// Unique index trên cặp (reelId, voterHash):
// cùng 1 người ký lần 2 cho cùng 1 clip -> MongoDB báo lỗi E11000
appealSignatureSchema.index({ reelId: 1, voterHash: 1 }, { unique: true });

export const AppealSignature = mongoose.model('AppealSignature', appealSignatureSchema);
