import { Schema, model } from 'mongoose';

// Mongoose 8. Mỗi collection có index createdAt giảm dần (slide 25) và clientRequestId duy nhất (slide 36/42).

const PostSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, maxlength: 60 },
    caption: { type: String, required: true, maxlength: 280 },
    mediaUrl: { type: String, required: true },
    track: { type: String, enum: ['A', 'B'], required: true },
    clientRequestId: { type: String, required: true },
  },
  { timestamps: true },
);
PostSchema.index({ createdAt: -1 });
PostSchema.index({ clientRequestId: 1 }, { unique: true });
export const PostModel = model('Post', PostSchema);

const ReelSchema = new Schema(
  {
    title: { type: String, required: true },
    videoUrl: { type: String, required: true },
    posterUrl: { type: String, required: true },
    isSample: { type: Boolean, default: true },
    clientRequestId: { type: String, required: true },
  },
  { timestamps: true },
);
ReelSchema.index({ createdAt: -1 });
ReelSchema.index({ clientRequestId: 1 }, { unique: true });
export const ReelModel = model('Reel', ReelSchema);

const MatchSchema = new Schema(
  { round: Number, opponent: String, goalsFor: Number, goalsAgainst: Number, playedAt: String },
  { _id: false },
);
const RowSchema = new Schema({ team: String, played: Number, points: Number, goalDiff: Number }, { _id: false });
const StreakSchema = new Schema(
  {
    team: { type: String, required: true, unique: true },
    isSample: { type: Boolean, default: true },
    matches: [MatchSchema],
    table: [RowSchema],
  },
  { timestamps: true },
);
StreakSchema.index({ createdAt: -1 });
export const StreakModel = model('Streak', StreakSchema);

const ReactionSchema = new Schema(
  {
    team: { type: String, required: true },
    authorUid: { type: String, required: true },
    author: { type: String, required: true },
    text: { type: String, required: true, maxlength: 200 },
    clientRequestId: { type: String, required: true },
  },
  { timestamps: true },
);
ReactionSchema.index({ team: 1, createdAt: -1 });
ReactionSchema.index({ clientRequestId: 1 }, { unique: true });
export const ReactionModel = model('Reaction', ReactionSchema);

const PetitionSchema = new Schema(
  {
    _id: { type: String },
    title: { type: String, required: true },
    count: { type: Number, default: 0, min: 0 },
    goal: { type: Number, required: true },
  },
  { timestamps: true },
);
PetitionSchema.index({ createdAt: -1 });
export const PetitionModel = model('Petition', PetitionSchema);

// Mỗi người chỉ ký một lần: index duy nhất (petitionId, uid) chặn ký trùng ở tầng DB.
const SignatureSchema = new Schema(
  { petitionId: { type: String, required: true }, uid: { type: String, required: true } },
  { timestamps: true },
);
SignatureSchema.index({ petitionId: 1, uid: 1 }, { unique: true });
SignatureSchema.index({ createdAt: -1 });
export const SignatureModel = model('Signature', SignatureSchema);

export const isDuplicateKey = (e: unknown): boolean =>
  typeof e === 'object' && e !== null && 'code' in e && (e as { code: unknown }).code === 11000;
