// Builds the real Express app against in-memory adapters for API tests.
import { createApp } from '../src/app.js';
import type { TokenVerifier } from '../src/auth/verifier.js';
import type { Publisher } from '../src/realtime/publisher.js';
import { startRelay } from '../src/realtime/relay.js';
import { TrackerService } from '../src/realtime/trackerService.js';
import { DEMO_SEASON, LEAGUE_TEAMS, seedKey } from '../src/seed/demoSeason.js';
import { MemoryStore } from '../src/store/memoryStore.js';

/** Fake Firebase: "admin-token" → admin uid, "fan-token" → fan, "claim-token" → admin via custom claim. */
export const fakeVerifier: TokenVerifier = {
  mode: 'firebase',
  verify(token) {
    switch (token) {
      case 'admin-token':
        return Promise.resolve({ uid: 'admin-uid', email: 'coach@mandan.example' });
      case 'fan-token':
        return Promise.resolve({ uid: 'fan-uid', name: 'Loyal Fan' });
      case 'fan2-token':
        return Promise.resolve({ uid: 'fan2-uid' });
      case 'claim-token':
        return Promise.resolve({ uid: 'claim-uid', admin: true });
      default:
        return Promise.reject(new Error('Firebase ID token has invalid signature'));
    }
  },
};

export class RecordingPublisher implements Publisher {
  readonly enabled = true;
  readonly sent: { channel: string; event: string; data: unknown }[] = [];
  publish(channel: string, event: string, data: unknown) {
    this.sent.push({ channel, event, data });
    return Promise.resolve();
  }
}

export async function makeTestApp(options: { seed?: boolean; writeRateLimitPerMin?: number } = {}) {
  const store = new MemoryStore();
  if (options.seed !== false) {
    for (const m of DEMO_SEASON) await store.createMatch(m, seedKey(m));
  }
  const publisher = new RecordingPublisher();
  const tracker = new TrackerService(store, { team: 'Man Dan FC', leagueTeams: LEAGUE_TEAMS });
  const relay = startRelay({ store, tracker, publisher, debounceMs: 5 });
  const app = createApp({
    store,
    tracker,
    publisher,
    verifier: fakeVerifier,
    adminUids: ['admin-uid'],
    corsOrigins: ['http://localhost:5173'],
    writeRateLimitPerMin: options.writeRateLimitPerMin ?? 1000,
  });
  return { app, store, publisher, relay, tracker };
}
