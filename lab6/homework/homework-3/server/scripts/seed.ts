// npm run seed            → upserts the demo season into MongoDB (idempotent, safe to re-run)
// npm run seed -- --reset → wipes this database's matches and reactions first
import mongoose from 'mongoose';
import { loadEnv } from '../src/config/env.js';
import { buildTrackerSummary } from '../src/domain/league.js';
import { DEMO_SEASON, LEAGUE_TEAMS, seedKey } from '../src/seed/demoSeason.js';
import { MatchModel } from '../src/models/Match.js';
import { ReactionModel } from '../src/models/Reaction.js';
import { MongoStore } from '../src/store/mongoStore.js';

const env = loadEnv({ ...process.env, DATA_STORE: 'mongo', SEED_DEMO: 'false' });
if (!env.MONGODB_URI) throw new Error('MONGODB_URI is required');

const store = await MongoStore.connect(env.MONGODB_URI, { changeStreams: false });
if (process.argv.includes('--reset')) {
  await Promise.all([MatchModel.deleteMany({}), ReactionModel.deleteMany({})]);
  console.info('[seed] cleared matches and reactions');
}
let created = 0;
for (const m of DEMO_SEASON) {
  try {
    const res = await store.createMatch(m, seedKey(m));
    if (res.created) created++;
  } catch (err) {
    console.warn(`[seed] skipped matchday ${m.matchday} ${m.homeTeam}-${m.awayTeam}: ${String(err)}`);
  }
}
const s = buildTrackerSummary(env.TRACKED_TEAM, await store.listMatches(), { leagueTeams: LEAGUE_TEAMS });
console.info(
  `[seed] created ${created}/${DEMO_SEASON.length} | ${s.team}: ${s.position ?? '-'}/${s.teamsCount}, losing streak ${s.losingStreak}`,
);
await store.close();
await mongoose.disconnect();
