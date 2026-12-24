import type { z } from 'zod';
import { PostListSchema, PostSchema, type Post } from '../types/post';
import { StoryListSchema, StorySchema, type Story } from '../types/story';
import { SignedUploadSchema, type AllowedMime, type MediaPurpose, type SignedUpload } from '../types/upload';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type TokenGetter = () => Promise<string | null>;

export interface ApiOptions {
  baseUrl: string;
  getToken: TokenGetter;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export interface Api {
  listPosts(signal?: AbortSignal): Promise<Post[]>;
  createPost(input: { caption: string; mediaUrl: string }): Promise<Post>;
  verifyPost(id: string, verified: boolean): Promise<Post>;
  listStories(signal?: AbortSignal): Promise<Story[]>;
  createStory(input: { label: string; mediaUrl: string }): Promise<Story>;
  signUpload(input: { mimeType: AllowedMime; size: number; purpose: MediaPurpose }): Promise<SignedUpload>;
}

// Every call checks response.ok, parses the body with Zod and can be aborted or time out.
export function createApi({ baseUrl, getToken, fetchImpl = fetch, timeoutMs = 15_000 }: ApiOptions): Api {
  async function request<S extends z.ZodType>(
    schema: S,
    path: string,
    init: { method?: 'GET' | 'POST'; body?: unknown; auth?: boolean; signal?: AbortSignal | undefined } = {},
  ): Promise<z.infer<S>> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (init.body !== undefined) headers['Content-Type'] = 'application/json';
    const token = await getToken();
    if (init.auth && !token) throw new ApiError(401, 'Sign in first.');
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const signals = [AbortSignal.timeout(timeoutMs), ...(init.signal ? [init.signal] : [])];
    let res: Response;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, {
        method: init.method ?? 'GET',
        headers,
        ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
        signal: AbortSignal.any(signals),
      });
    } catch (err) {
      // Checked by name: the DOMException class differs between browsers, Node and test runtimes.
      if ((err as { name?: unknown } | null)?.name === 'TimeoutError') throw new ApiError(0, 'The server took too long to answer.');
      throw err;
    }
    if (!res.ok) {
      const body: unknown = await res.json().catch(() => null);
      const message = typeof (body as { error?: unknown })?.error === 'string' ? (body as { error: string }).error : `Request failed (${res.status})`;
      throw new ApiError(res.status, message);
    }
    const parsed = schema.safeParse(await res.json());
    if (!parsed.success) throw new ApiError(res.status, 'The server sent data in an unexpected format.');
    return parsed.data;
  }

  return {
    listPosts: (signal) => request(PostListSchema, '/api/v2/posts', { signal }),
    createPost: (input) => request(PostSchema, '/api/v2/posts', { method: 'POST', body: input, auth: true }),
    verifyPost: (id, verified) =>
      request(PostSchema, `/api/v2/posts/${encodeURIComponent(id)}/verify`, { method: 'POST', body: { verified }, auth: true }),
    listStories: (signal) => request(StoryListSchema, '/api/v2/stories', { signal }),
    createStory: (input) => request(StorySchema, '/api/v2/stories', { method: 'POST', body: input, auth: true }),
    signUpload: (input) => request(SignedUploadSchema, '/api/v2/media/sign', { method: 'POST', body: input, auth: true }),
  };
}
