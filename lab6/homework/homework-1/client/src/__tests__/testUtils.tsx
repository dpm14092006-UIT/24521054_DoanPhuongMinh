import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { vi } from 'vitest';
import type { Api } from '../lib/api';
import type { AuthService, AuthUserView } from '../lib/auth';
import type { RealtimeClient, RealtimeFactory } from '../lib/realtime';
import { ServicesContext, type Services } from '../lib/servicesContext';
import type { Post } from '../types/post';
import type { SignedUpload } from '../types/upload';

export const makePost = (over: Partial<Post> = {}): Post => ({
  _id: 'a'.repeat(24),
  authorUid: 'uid-bob',
  username: 'bob',
  caption: 'Broken barrier at gate 3',
  mediaUrl: 'https://res.cloudinary.com/demo/image/upload/lab6-hw1/uid-bob/posts/x.jpg',
  createdAt: '2026-12-19T09:00:00.000Z',
  verifyCount: 0,
  verifiedByMe: false,
  ...over,
});

export const SIGNED: SignedUpload = {
  uploadUrl: 'https://api.cloudinary.com/v1_1/demo/image/upload',
  cloudName: 'demo',
  apiKey: '123456',
  params: { timestamp: 1_766_134_800, public_id: 'lab6-hw1/uid-alice/posts/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8', allowed_formats: 'jpg,png,webp' },
  signature: 'f'.repeat(40),
  ttl: 3600,
  expiresAt: '2026-12-19T10:00:00.000Z',
};

export function fakeApi(over: Partial<Api> = {}): Api {
  return {
    listPosts: vi.fn(async () => []),
    createPost: vi.fn(async (input) => makePost({ _id: 'c'.repeat(24), authorUid: 'uid-alice', username: 'alice', ...input })),
    verifyPost: vi.fn(async (id, verified) => makePost({ _id: id, verifiedByMe: verified, verifyCount: verified ? 1 : 0 })),
    listStories: vi.fn(async () => []),
    createStory: vi.fn(async (input) => ({
      _id: 's'.repeat(24),
      username: 'alice',
      label: input.label,
      mediaUrl: input.mediaUrl,
      createdAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    })),
    signUpload: vi.fn(async () => SIGNED),
    ...over,
  };
}

export function fakeAuth(user: AuthUserView | null): AuthService {
  return {
    subscribe: (listener) => {
      listener(user);
      return () => undefined;
    },
    signIn: vi.fn(async () => undefined),
    signOut: vi.fn(async () => undefined),
    getIdToken: async () => (user ? 'token' : null),
  };
}

// Fake Pusher: records lifecycle calls and lets a test emit server events.
export function fakeRealtime() {
  const handlers = new Map<string, Array<(data: unknown) => void>>();
  const calls = { subscribe: [] as string[], unsubscribe: [] as string[], unbindAll: 0, disconnect: 0, clients: 0 };
  const factory: RealtimeFactory = () => {
    calls.clients++;
    const client: RealtimeClient = {
      subscribe(channel) {
        calls.subscribe.push(channel);
        return {
          bind(event, fn) {
            const key = `${channel}:${event}`;
            handlers.set(key, [...(handlers.get(key) ?? []), fn]);
          },
          unbind_all() {
            calls.unbindAll++;
            for (const key of [...handlers.keys()]) if (key.startsWith(`${channel}:`)) handlers.delete(key);
          },
        };
      },
      unsubscribe(channel) {
        calls.unsubscribe.push(channel);
      },
      disconnect() {
        calls.disconnect++;
      },
    };
    return client;
  };
  const emit = (channel: string, event: string, data: unknown) => {
    for (const fn of handlers.get(`${channel}:${event}`) ?? []) fn(data);
  };
  const listenerCount = () => [...handlers.values()].reduce((n, list) => n + list.length, 0);
  return { factory, emit, calls, listenerCount };
}

export function renderWithServices(ui: ReactElement, services: Partial<Services> = {}) {
  const value: Services = {
    api: fakeApi(),
    auth: fakeAuth(null),
    upload: vi.fn(async () => 'https://res.cloudinary.com/demo/image/upload/v1/lab6-hw1/uid-alice/posts/0b1c2d3e-4f50-4a61-8b72-93a4b5c6d7e8.jpg'),
    realtime: null,
    ...services,
  };
  return { ...render(<ServicesContext value={value}>{ui}</ServicesContext>), services: value };
}
