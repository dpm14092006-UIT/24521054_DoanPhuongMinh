import { Schema, model, type InferSchemaType } from 'mongoose';

// Mongoose Post schema (same API in v8 and v9). Media bytes live on the CDN; MongoDB keeps only the URL and who verified it.
const PostSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true, trim: true, maxlength: 60 },
    caption: { type: String, required: true, trim: true, maxlength: 500 },
    mediaUrl: { type: String, required: true, match: /^https:\/\// },
    // Set of Firebase uids ($addToSet / $pull), so one user counts once.
    verifiedBy: { type: [String], default: [] },
  },
  { timestamps: true, versionKey: false },
);

// Feed: newest first.
PostSchema.index({ createdAt: -1 });
// "My posts": find({ authorUid }).sort({ createdAt: -1 }).
PostSchema.index({ authorUid: 1, createdAt: -1 });

export type PostDoc = InferSchemaType<typeof PostSchema>;
export const PostModel = model('Post', PostSchema);
