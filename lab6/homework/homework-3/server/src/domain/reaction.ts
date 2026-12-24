// Fan reaction "stories" posted after a match. They expire like social stories.
import type { Mood } from './schemas.js';

export interface Reaction {
  id: string;
  matchId: string;
  authorUid: string;
  authorName: string;
  mood: Mood;
  text: string;
  createdAt: Date;
  expiresAt: Date;
}

/** What the API and Pusher expose: the author's uid stays on the server. */
export interface PublicReaction {
  id: string;
  matchId: string;
  authorName: string;
  mood: Mood;
  text: string;
  createdAt: string;
  expiresAt: string;
}

export function toPublicReaction(r: Reaction): PublicReaction {
  return {
    id: r.id,
    matchId: r.matchId,
    authorName: r.authorName,
    mood: r.mood,
    text: r.text,
    createdAt: r.createdAt.toISOString(),
    expiresAt: r.expiresAt.toISOString(),
  };
}
