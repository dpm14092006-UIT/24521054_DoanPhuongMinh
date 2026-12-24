// Mongoose model for a match result. Indexes back the uniqueness rules and the
// newest-first queries; see AI_FAILURE_AUDIT.md for why Mongoose 9 replaced 8.
import { Schema, model, type InferSchemaType } from 'mongoose';

const teamName = { type: String, required: true, trim: true, minlength: 2, maxlength: 40 };
const goals = { type: Number, required: true, min: 0, max: 30, validate: Number.isInteger };

export const matchSchema = new Schema(
  {
    matchday: { type: Number, required: true, min: 1, max: 60, validate: Number.isInteger },
    homeTeam: teamName,
    awayTeam: teamName,
    homeGoals: goals,
    awayGoals: goals,
    playedAt: { type: Date, required: true },
    // Set only when the admin client sends an Idempotency-Key header.
    idempotencyKey: { type: String, required: false },
  },
  { timestamps: true, strict: 'throw', optimisticConcurrency: true },
);

// One result per fixture and matchday.
matchSchema.index({ matchday: 1, homeTeam: 1, awayTeam: 1 }, { unique: true });
// Replays of the same Idempotency-Key hit this index (partial: only documents that have a key).
matchSchema.index(
  { idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
// Newest-first listing and per-team streak scans.
matchSchema.index({ playedAt: -1, createdAt: -1 });
matchSchema.index({ homeTeam: 1, playedAt: -1 });
matchSchema.index({ awayTeam: 1, playedAt: -1 });

matchSchema.pre('validate', function rejectSelfMatch() {
  if (this.homeTeam === this.awayTeam) {
    this.invalidate('awayTeam', 'A team cannot play itself');
  }
});

export type MatchDoc = InferSchemaType<typeof matchSchema> & { _id: unknown };
export const MatchModel = model('Match', matchSchema);
