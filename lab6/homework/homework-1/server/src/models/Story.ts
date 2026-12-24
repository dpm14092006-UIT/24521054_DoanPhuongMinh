import { Schema, model, type InferSchemaType } from 'mongoose';

const StorySchema = new Schema(
  {
    authorUid: { type: String, required: true },
    username: { type: String, required: true, trim: true, maxlength: 60 },
    label: { type: String, required: true, trim: true, maxlength: 80 },
    mediaUrl: { type: String, required: true, match: /^https:\/\// },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, versionKey: false },
);

// TTL index: MongoDB deletes each story when expiresAt is reached (24 h after it was posted).
StorySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
StorySchema.index({ createdAt: -1 });

export type StoryDoc = InferSchemaType<typeof StorySchema>;
export const StoryModel = model('Story', StorySchema);
