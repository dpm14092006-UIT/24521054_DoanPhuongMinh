import mongoose from 'mongoose';

// Bản nháp kháng nghị cộng đồng. Chỉ "staged" (chờ duyệt), KHÔNG tự gửi đi đâu cả.
const appealDraftSchema = new mongoose.Schema(
  {
    reelId: { type: mongoose.Schema.Types.ObjectId, ref: 'EvidenceReel', required: true },
    message: { type: String, required: true, minlength: 20, maxlength: 500 },
    verifiedData: {
      fps: { type: Number, required: true },
      verticalRecoilDeg: { type: Number, required: true },
      syncOffsetMs: { type: Number, required: true },
    },
    source: { type: String, enum: ['human', 'agent'], required: true },
    status: { type: String, enum: ['staged'], default: 'staged' },
  },
  { timestamps: true }
);

export const AppealDraft = mongoose.model('AppealDraft', appealDraftSchema);
