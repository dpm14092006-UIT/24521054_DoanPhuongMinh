// Wires env → concrete adapters. Kept apart from server.ts so tests can boot it in memory mode.
import { createApp } from './app.js';
import { createDevVerifier, createFirebaseVerifier, type TokenVerifier } from './auth/verifier.js';
import type { Env } from './config/env.js';
import { createPusherPublisher, noopPublisher, type Publisher } from './realtime/publisher.js';
import { startRelay } from './realtime/relay.js';
import { TrackerService } from './realtime/trackerService.js';
import { DEMO_SEASON, LEAGUE_TEAMS, seedKey } from './seed/demoSeason.js';
import { MemoryStore } from './store/memoryStore.js';
import type { Store } from './store/types.js';

export async function createStore(env: Env): Promise<Store> {
  const reactionTtlMs = env.REACTION_TTL_HOURS * 3600_000;
  if (env.DATA_STORE === 'memory') {
    const store = new MemoryStore({ reactionTtlMs });
    if (env.SEED_DEMO) {
      for (const m of DEMO_SEASON) await store.createMatch(m, seedKey(m));
    }
    return store;
  }
  // Loaded lazily so memory mode (tests, E2E) never needs Mongoose to connect.
  const { MongoStore } = await import('./store/mongoStore.js');
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  return MongoStore.connect(env.MONGODB_URI, { reactionTtlMs });
}

export function createVerifier(env: Env): TokenVerifier {
  if (env.AUTH_MODE === 'dev') return createDevVerifier();
  if (!env.FIREBASE_PROJECT_ID) throw new Error('FIREBASE_PROJECT_ID is required');
  return createFirebaseVerifier(env.FIREBASE_PROJECT_ID);
}

export function createPublisher(env: Env): Publisher {
  if (env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET) {
    return createPusherPublisher({
      appId: env.PUSHER_APP_ID,
      key: env.PUSHER_KEY,
      secret: env.PUSHER_SECRET,
      cluster: env.PUSHER_CLUSTER,
    });
  }
  return noopPublisher;
}

export async function bootstrap(env: Env, overrides: { publisher?: Publisher } = {}) {
  const store = await createStore(env);
  const publisher = overrides.publisher ?? createPublisher(env);
  const tracker = new TrackerService(store, { team: env.TRACKED_TEAM, leagueTeams: LEAGUE_TEAMS });
  const relay = startRelay({ store, tracker, publisher });
  const app = createApp({
    store,
    tracker,
    publisher,
    verifier: createVerifier(env),
    adminUids: env.ADMIN_UIDS,
    corsOrigins: env.CLIENT_ORIGIN,
    writeRateLimitPerMin: env.WRITE_RATE_LIMIT_PER_MIN,
  });
  return {
    app,
    store,
    relay,
    async close() {
      relay.stop();
      await store.close();
    },
  };
}
