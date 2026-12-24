// Interfaces between the HTTP layer and the outside world (Firebase, MongoDB, Cloudinary, Pusher).
// Production wires real adapters in server.ts; tests wire in-memory fakes, so no cloud secret is needed.
import type { MediaPurpose, AllowedMime } from './schemas/media.js';

export interface AuthUser {
  uid: string;
  displayName: string;
}

// Throws when the token is missing, malformed, expired or revoked.
export type TokenVerifier = (idToken: string) => Promise<AuthUser>;

export interface PostRecord {
  id: string;
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
  verifiedBy: string[];
  createdAt: Date;
}

export interface NewPost {
  authorUid: string;
  username: string;
  caption: string;
  mediaUrl: string;
}

export interface PostRepository {
  listRecent(options: { limit: number; before?: Date }): Promise<PostRecord[]>;
  create(input: NewPost): Promise<PostRecord>;
  findById(id: string): Promise<PostRecord | null>;
  setVerified(id: string, uid: string, verified: boolean): Promise<PostRecord | null>;
}

export interface StoryRecord {
  id: string;
  authorUid: string;
  username: string;
  label: string;
  mediaUrl: string;
  createdAt: Date;
  expiresAt: Date;
}

export interface StoryRepository {
  listActive(now: Date): Promise<StoryRecord[]>;
  create(input: Omit<StoryRecord, 'id' | 'createdAt'>): Promise<StoryRecord>;
}

// Cloudinary signed direct-upload parameters. The browser posts `params`, `api_key`, `signature`
// and the file to `uploadUrl`; Cloudinary rejects any other params or a timestamp older than 1 hour.
export interface SignedUpload {
  uploadUrl: string;
  cloudName: string;
  apiKey: string;
  params: { timestamp: number; public_id: string; allowed_formats: string };
  signature: string;
  ttl: number;
  expiresAt: string;
}

export interface MediaStorage {
  sign(input: { uid: string; purpose: MediaPurpose; nowMs: number }): SignedUpload;
  isOwnedUrl(url: string, uid: string, purpose: MediaPurpose): boolean;
  uploadBuffer(buffer: Buffer, input: { uid: string; purpose: MediaPurpose; mimeType: AllowedMime }): Promise<string>;
}

export interface RealtimePublisher {
  publish(channel: string, event: string, payload: unknown): Promise<void>;
}

export interface AppDeps {
  allowedOrigins: string[];
  verifyToken: TokenVerifier;
  posts: PostRepository;
  stories: StoryRepository;
  media: MediaStorage;
  realtime: RealtimePublisher;
  now?: () => Date;
}
