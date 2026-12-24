import { Schema, model } from 'mongoose';

const postSchema = new Schema(
  {
    authorUid: { type: String, required: true, index: true },
    username: { type: String, required: true },
    caption: { type: String, required: true, maxlength: 500 },
    mediaUrl: { type: String, required: true },
    clientRequestId: { type: String, required: true },
  },
  { timestamps: true },
);

postSchema.index({ createdAt: -1 });
postSchema.index({ authorUid: 1, clientRequestId: 1 }, { unique: true });

export const Post = model('Post', postSchema);
