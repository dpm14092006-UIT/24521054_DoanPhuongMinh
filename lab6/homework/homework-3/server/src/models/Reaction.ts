// Mongoose model for post-match fan reaction stories (expire through a TTL index).
import { Schema, model, type InferSchemaType } from 'mongoose';
import { MOODS } from '../domain/schemas.js';

export const reactionSchema = new Schema(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    authorUid: { type: String, required: true, maxlength: 128 },
    authorName: { type: String, required: true, trim: true, maxlength: 40 },
    mood: { type: String, required: true, enum: MOODS },
    text: { type: String, required: true, trim: true, minlength: 1, maxlength: 280 },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, strict: 'throw' },
);

// Stories for one match, newest first (explicit createdAt-descending compound index).
reactionSchema.index({ matchId: 1, createdAt: -1 });
// Global newest-first feed.
reactionSchema.index({ createdAt: -1 });
// One story per fan per match.
reactionSchema.index({ matchId: 1, authorUid: 1 }, { unique: true });
// MongoDB removes a story once expiresAt has passed.
reactionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type ReactionDoc = InferSchemaType<typeof reactionSchema>;
export const ReactionModel = model('Reaction', reactionSchema);
