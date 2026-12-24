import type { PostRecord, StoryRecord } from '../ports.js';

// One wire shape for a post everywhere (REST + Pusher); it equals the client's Zod PostSchema.
export interface PostJson {
  _id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  createdAt: string;
  verifyCount: number;
  verifiedByMe: boolean;
}

export function toPostJson(post: PostRecord, viewerUid?: string): PostJson {
  return {
    _id: post.id,
    authorUid: post.authorUid,
    username: post.username,
    caption: post.caption,
    mediaUrl: post.mediaUrl,
    createdAt: post.createdAt.toISOString(),
    verifyCount: post.verifiedBy.length,
    verifiedByMe: viewerUid ? post.verifiedBy.includes(viewerUid) : false,
  };
}

export interface StoryJson {
  _id: string;
  username: string;
  label: string;
  mediaUrl: string;
  createdAt: string;
  expiresAt: string;
}

export function toStoryJson(story: StoryRecord): StoryJson {
  return {
    _id: story.id,
    username: story.username,
    label: story.label,
    mediaUrl: story.mediaUrl,
    createdAt: story.createdAt.toISOString(),
    expiresAt: story.expiresAt.toISOString(),
  };
}
