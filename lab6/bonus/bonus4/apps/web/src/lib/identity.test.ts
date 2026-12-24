import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const identity = vi.hoisted(() => ({ currentUser: null as null | { uid: string; getIdToken: () => Promise<string> } }));
vi.mock('./firebase', () => ({ auth: identity }));
import { AccountChangedError, type Draft, submitDraft } from './api';

const uploads: Upload[] = [];
class Upload {
  status = 200;
  responseText = JSON.stringify({ secure_url: 'https://res.cloudinary.com/demo/image/upload/evidence-feed/A/proof.png' });
  upload = { onprogress: null };
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  open = vi.fn();
  send = vi.fn();
  constructor() { uploads.push(this); }
}

const draft: Draft = {
  uid: 'A', username: 'A', caption: 'Draft owned by account A',
  clientRequestId: '10000000-0000-4000-8000-000000000001',
  file: new File([Uint8Array.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,0,0,0,0])], 'proof.png', { type: 'image/png' }),
  createdAt: '2026-12-24T00:00:00.000Z',
};
const signed = { uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload', fields: {} };
const asUser = (uid: string) => ({ uid, getIdToken: async () => `token-${uid}` });

beforeEach(() => {
  identity.currentUser = asUser('A');
  uploads.length = 0;
  vi.stubGlobal('XMLHttpRequest', Upload);
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('never signs a draft owned by another account', async () => {
  identity.currentUser = asUser('B');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  await expect(submitDraft(draft)).rejects.toBeInstanceOf(AccountChangedError);
  expect(fetch).not.toHaveBeenCalled();
});

it('an account switch while getting a token cannot send the signing request', async () => {
  let resolveToken!: (value: string) => void;
  identity.currentUser = { uid: 'A', getIdToken: () => new Promise(resolve => { resolveToken = resolve; }) };
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  const result = submitDraft(draft);
  const rejection = expect(result).rejects.toBeInstanceOf(AccountChangedError);
  await vi.waitFor(() => expect(resolveToken).toBeTypeOf('function'));
  identity.currentUser = asUser('B');
  resolveToken('token-A');
  await rejection;
  expect(fetch).not.toHaveBeenCalled();
});

it('an account switch after Cloudinary upload cannot publish the draft with the new token', async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(signed));
  vi.stubGlobal('fetch', fetch);
  const result = submitDraft(draft);
  const rejection = expect(result).rejects.toBeInstanceOf(AccountChangedError);
  await vi.waitFor(() => expect(uploads).toHaveLength(1));
  identity.currentUser = asUser('B');
  uploads[0]!.onload?.();
  await rejection;
  expect(fetch).toHaveBeenCalledTimes(1); // signing only, no POST /posts
});

it('unchanged owner signs and publishes with that owner token', async () => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(Response.json(signed))
    .mockResolvedValueOnce(Response.json({ ...draft, file: undefined, _id: 'saved', authorUid: 'A', mediaUrl: 'https://res.cloudinary.com/demo/image/upload/evidence-feed/A/proof.png' }));
  vi.stubGlobal('fetch', fetch);
  const result = submitDraft(draft);
  await vi.waitFor(() => expect(uploads).toHaveLength(1));
  uploads[0]!.onload?.();
  expect((await result).authorUid).toBe('A');
  expect(fetch.mock.calls.map(call => call[1].headers.Authorization)).toEqual(['Bearer token-A', 'Bearer token-A']);
});
