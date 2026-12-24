// Typed REST client. Every response is parsed with Zod; a server that drifts from the
// contract surfaces as a clear error instead of `undefined` deep inside a component.
import type { z } from 'zod';
import {
  apiErrorSchema,
  matchResponseSchema,
  meSchema,
  reactionListSchema,
  reactionResponseSchema,
  trackerSummarySchema,
  type MatchJson,
  type Me,
  type Mood,
  type Reaction,
  type TrackerSummary,
} from './schemas';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'error',
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type TokenGetter = () => Promise<string | null>;

export interface NewMatch {
  matchday: number;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  /** ISO 8601 with offset. */
  playedAt: string;
}

export interface Api {
  getTracker(signal?: AbortSignal): Promise<TrackerSummary>;
  listReactions(signal?: AbortSignal): Promise<Reaction[]>;
  postReaction(input: { matchId: string; mood: Mood; text: string }): Promise<Reaction>;
  createMatch(input: NewMatch, idempotencyKey: string): Promise<MatchJson>;
  me(): Promise<Me>;
}

export function createApi(baseUrl: string, getToken: TokenGetter, fetchImpl: typeof fetch = fetch): Api {
  async function call<S extends z.ZodType>(
    schema: S,
    path: string,
    init: RequestInit & { auth?: boolean } = {},
  ): Promise<z.output<S>> {
    const headers = new Headers(init.headers);
    if (init.body !== undefined) headers.set('Content-Type', 'application/json');
    if (init.auth) {
      const token = await getToken();
      if (!token) throw new ApiError(401, 'Sign in first', 'unauthorized');
      headers.set('Authorization', `Bearer ${token}`);
    }
    let res: Response;
    try {
      res = await fetchImpl(`${baseUrl}${path}`, { ...init, headers });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
      throw new ApiError(0, 'Cannot reach the tracker API. Check your connection.', 'network');
    }
    const body: unknown = res.status === 204 ? null : await res.json().catch(() => null);
    if (!res.ok) {
      const parsed = apiErrorSchema.safeParse(body);
      throw new ApiError(
        res.status,
        parsed.success ? parsed.data.error.message : `Request failed (${res.status})`,
        parsed.success ? parsed.data.error.code : 'error',
      );
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new ApiError(res.status, 'The API sent data in an unexpected shape', 'contract');
    return parsed.data;
  }

  return {
    getTracker: (signal) => call(trackerSummarySchema, '/api/v1/tracker', signal ? { signal } : {}),
    listReactions: async (signal) =>
      (await call(reactionListSchema, '/api/v1/reactions?limit=20', signal ? { signal } : {})).reactions,
    postReaction: async (input) =>
      (await call(reactionResponseSchema, '/api/v1/reactions', { method: 'POST', body: JSON.stringify(input), auth: true }))
        .reaction,
    createMatch: async (input, idempotencyKey) =>
      (
        await call(matchResponseSchema, '/api/v1/matches', {
          method: 'POST',
          body: JSON.stringify(input),
          headers: { 'Idempotency-Key': idempotencyKey },
          auth: true,
        })
      ).match,
    me: async () => (await call(meSchema, '/api/v1/me', { auth: true })).user,
  };
}
