import { describe, expect, it, vi } from 'vitest';
import { ApiError, createApi } from '../lib/api';
import { makePost } from './testUtils';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('api client', () => {
  it('sends the bearer token and parses the response with Zod', async () => {
    const fetchImpl = vi.fn(async () => json(201, makePost()));
    const api = createApi({ baseUrl: 'https://api.test', getToken: async () => 'id-token', fetchImpl });
    const post = await api.createPost({ caption: 'c', mediaUrl: 'https://x/y.jpg' });
    expect(post._id).toBe(makePost()._id);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.test/api/v2/posts');
    expect((init.headers as Record<string, string>)['Authorization']).toBe('Bearer id-token');
    expect(init.method).toBe('POST');
  });

  it('turns a 401 into an ApiError with the server message (checks response.ok)', async () => {
    const api = createApi({ baseUrl: '', getToken: async () => 'expired', fetchImpl: async () => json(401, { error: 'Invalid or expired token' }) });
    await expect(api.signUpload({ mimeType: 'image/png', size: 1, purpose: 'post' })).rejects.toMatchObject({ status: 401, message: 'Invalid or expired token' });
  });

  it('turns a 500 with a non-JSON body into an ApiError', async () => {
    const api = createApi({ baseUrl: '', getToken: async () => null, fetchImpl: async () => new Response('<html>oops</html>', { status: 500 }) });
    const err = await api.listPosts().catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).status).toBe(500);
  });

  it('rejects a 200 whose body does not match the schema', async () => {
    const api = createApi({ baseUrl: '', getToken: async () => null, fetchImpl: async () => json(200, [{ _id: 1 }]) });
    await expect(api.listPosts()).rejects.toThrow('unexpected format');
  });

  it('does not call the network for a mutation when signed out', async () => {
    const fetchImpl = vi.fn();
    const api = createApi({ baseUrl: '', getToken: async () => null, fetchImpl });
    await expect(api.verifyPost('x', true)).rejects.toMatchObject({ status: 401 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('honours an AbortSignal', async () => {
    // Behaves like real fetch: rejects at once for an already-aborted signal, or when it aborts later.
    const fetchImpl = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_resolve, reject) => {
          const fail = () => reject(new DOMException('aborted', 'AbortError'));
          if (init?.signal?.aborted) fail();
          else init?.signal?.addEventListener('abort', fail);
        }),
    );
    const api = createApi({ baseUrl: '', getToken: async () => null, fetchImpl: fetchImpl as unknown as typeof fetch });
    const controller = new AbortController();
    const pending = api.listPosts(controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('times out a hanging request with a readable error', async () => {
    const fetchImpl = vi.fn((_url: string, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => init?.signal?.addEventListener('abort', () => reject(init.signal?.reason))),
    );
    const api = createApi({ baseUrl: '', getToken: async () => null, fetchImpl: fetchImpl as unknown as typeof fetch, timeoutMs: 20 });
    await expect(api.listPosts()).rejects.toMatchObject({ status: 0, message: 'The server took too long to answer.' });
  });
});
