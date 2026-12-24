import { describe, expect, it, vi } from 'vitest';
import { makeSummary } from '../test/fixtures';
import { ApiError, createApi } from './api';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('createApi', () => {
  it('parses the tracker summary', async () => {
    const fetchMock = vi.fn().mockResolvedValue(json(200, makeSummary()));
    const api = createApi('http://api', () => Promise.resolve(null), fetchMock);
    await expect(api.getTracker()).resolves.toMatchObject({ losingStreak: 4, position: 9 });
    expect(fetchMock).toHaveBeenCalledWith('http://api/api/v1/tracker', expect.anything());
  });

  it('rejects a response that breaks the contract', async () => {
    const api = createApi('http://api', () => Promise.resolve(null), vi.fn().mockResolvedValue(json(200, { losingStreak: '4' })));
    await expect(api.getTracker()).rejects.toMatchObject({ code: 'contract' });
  });

  it('turns API errors into ApiError with the server message', async () => {
    const api = createApi(
      'http://api',
      () => Promise.resolve('tok'),
      vi.fn().mockResolvedValue(json(409, { error: { code: 'conflict', message: 'You already posted a reaction story for this match' } })),
    );
    const err: unknown = await api.postReaction({ matchId: 'm', mood: 'proud', text: 'x' }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: 'conflict', message: 'You already posted a reaction story for this match' });
  });

  it('reports network failures in plain words', async () => {
    const api = createApi('http://api', () => Promise.resolve(null), vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(api.getTracker()).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it('sends the Bearer token and Idempotency-Key on admin writes', async () => {
    const match = { id: 'x', matchday: 9, homeTeam: 'A FC', awayTeam: 'B FC', homeGoals: 0, awayGoals: 0, playedAt: '2026-10-03T12:00:00.000Z' };
    const fetchMock = vi.fn().mockResolvedValue(json(201, { match }));
    const api = createApi('http://api', () => Promise.resolve('admin-token'), fetchMock);
    await api.createMatch({ matchday: 9, homeTeam: 'A FC', awayTeam: 'B FC', homeGoals: 0, awayGoals: 0, playedAt: match.playedAt }, 'key-12345678');
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = new Headers(init.headers);
    expect(headers.get('Authorization')).toBe('Bearer admin-token');
    expect(headers.get('Idempotency-Key')).toBe('key-12345678');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(init.method).toBe('POST');
  });

  it('refuses an authenticated call without a session', async () => {
    const fetchMock = vi.fn();
    const api = createApi('http://api', () => Promise.resolve(null), fetchMock);
    await expect(api.me()).rejects.toMatchObject({ status: 401 });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
