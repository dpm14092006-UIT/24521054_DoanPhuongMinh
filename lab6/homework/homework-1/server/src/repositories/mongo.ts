import type { Types } from 'mongoose';
import { PostModel } from '../models/Post.js';
import { StoryModel } from '../models/Story.js';
import type { PostRecord, PostRepository, StoryRecord, StoryRepository } from '../ports.js';

interface LeanPost {
  _id: Types.ObjectId;
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  verifiedBy?: string[];
  createdAt: Date;
}

interface LeanStory {
  _id: Types.ObjectId;
  authorUid: string;
  username: string;
  label: string;
  mediaUrl: string;
  createdAt: Date;
  expiresAt: Date;
}

const toPost = (d: LeanPost): PostRecord => ({
  id: d._id.toString(),
  authorUid: d.authorUid,
  username: d.username,
  caption: d.caption,
  mediaUrl: d.mediaUrl,
  verifiedBy: d.verifiedBy ?? [],
  createdAt: d.createdAt,
});

const toStory = (d: LeanStory): StoryRecord => ({
  id: d._id.toString(),
  authorUid: d.authorUid,
  username: d.username,
  label: d.label,
  mediaUrl: d.mediaUrl,
  createdAt: d.createdAt,
  expiresAt: d.expiresAt,
});

// Promise-based Mongoose queries with lean() (plain objects, no hydration cost).
export const mongoPosts: PostRepository = {
  async listRecent({ limit, before }) {
    const filter = before ? { createdAt: { $lt: before } } : {};
    const docs = await PostModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean<LeanPost[]>();
    return docs.map(toPost);
  },
  async create(input) {
    const doc = await PostModel.create(input);
    return toPost(doc.toObject() as LeanPost);
  },
  async findById(id) {
    const doc = await PostModel.findById(id).lean<LeanPost>();
    return doc ? toPost(doc) : null;
  },
  async setVerified(id, uid, verified) {
    const update = verified ? { $addToSet: { verifiedBy: uid } } : { $pull: { verifiedBy: uid } };
    const doc = await PostModel.findByIdAndUpdate(id, update, { returnDocument: 'after' }).lean<LeanPost>();
    return doc ? toPost(doc) : null;
  },
};

export const mongoStories: StoryRepository = {
  async listActive(now) {
    const docs = await StoryModel.find({ expiresAt: { $gt: now } }).sort({ createdAt: -1 }).limit(50).lean<LeanStory[]>();
    return docs.map(toStory);
  },
  async create(input) {
    const doc = await StoryModel.create(input);
    return toStory(doc.toObject() as LeanStory);
  },
};
