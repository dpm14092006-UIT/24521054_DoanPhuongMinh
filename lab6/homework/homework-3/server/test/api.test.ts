import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { REACTION_EVENT, SUMMARY_EVENT } from '../src/realtime/publisher.js';
import { makeTestApp } from './testApp.js';

const admin = { Authorization: 'Bearer admin-token' };
const fan = { Authorization: 'Bearer fan-token' };

const draw = {
  matchday: 9,
  homeTeam: 'Man Dan FC',
  awayTeam: 'Quy Nhon Kites',
  homeGoals: 0,
  awayGoals: 0,
  playedAt: '2026-10-03T19:00:00+07:00',
};

describe('public reads', () => {
  it('GET /healthz reports realtime and auth modes', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/healthz').expect(200);
    expect(res.body).toEqual({ ok: true, realtime: 'pusher', auth: 'firebase' });
  });

  it('GET /api/v1/tracker returns the seeded crisis state', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/api/v1/tracker').expect(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toMatchObject({ team: 'Man Dan FC', position: 9, teamsCount: 10, losingStreak: 4, isSecondFromBottom: true });
    expect(res.body.standings).toHaveLength(10);
    expect(res.body.recent[0]).toMatchObject({ matchday: 8, opponent: 'Hanoi Comets', outcome: 'L' });
  });

  it('GET /api/v1/matches lists results newest first', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/api/v1/matches').expect(200);
    expect(res.body.matches).toHaveLength(40);
    expect(res.body.matches[0].matchday).toBe(8);
    expect(res.body.matches.at(-1).matchday).toBe(1);
  });

  it('unknown routes return a JSON 404', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/api/v1/nope').expect(404);
    expect(res.body.error.code).toBe('not_found');
  });

  it('sets security headers and hides x-powered-by', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).get('/healthz');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('CORS allows the configured origin only', async () => {
    const { app } = await makeTestApp();
    const ok = await request(app).get('/healthz').set('Origin', 'http://localhost:5173');
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    const bad = await request(app).get('/healthz').set('Origin', 'https://evil.example');
    expect(bad.headers['access-control-allow-origin']).toBeUndefined();
    const pre = await request(app)
      .options('/api/v1/matches')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,idempotency-key,sentry-trace,baggage');
    expect(pre.status).toBe(204);
    expect(String(pre.headers['access-control-allow-headers'])).toMatch(/Idempotency-Key/);
  });
});

describe('Firebase Bearer guard', () => {
  it('rejects a write without a token with 401 and WWW-Authenticate', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).post('/api/v1/matches').send(draw).expect(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
    expect(res.body.error.code).toBe('unauthorized');
  });

  it('rejects a forged token with 401', async () => {
    const { app } = await makeTestApp();
    const res = await request(app).post('/api/v1/matches').set('Authorization', 'Bearer forged.jwt.value').send(draw).expect(401);
    expect(res.headers['www-authenticate']).toMatch(/invalid_token/);
  });

  it('rejects a non-Bearer scheme', async () => {
    const { app } = await makeTestApp();
    await request(app).post('/api/v1/matches').set('Authorization', 'Basic abc').send(draw).expect(401);
  });

  it('rejects a signed-in fan on admin routes with 403', async () => {
    const { app } = await makeTestApp();
    await request(app).post('/api/v1/matches').set(fan).send(draw).expect(403);
    await request(app).delete('/api/v1/matches/whatever').set(fan).expect(403);
  });

  it('accepts admins by uid list or by custom claim', async () => {
    const { app } = await makeTestApp();
    const me = await request(app).get('/api/v1/me').set(admin).expect(200);
    expect(me.body.user).toEqual({ uid: 'admin-uid', name: 'coach', isAdmin: true });
    const claim = await request(app).get('/api/v1/me').set('Authorization', 'Bearer claim-token').expect(200);
    expect(claim.body.user.isAdmin).toBe(true);
    const f = await request(app).get('/api/v1/me').set(fan).expect(200);
    expect(f.body.user).toEqual({ uid: 'fan-uid', name: 'Loyal Fan', isAdmin: false });
  });
});

describe('match results (admin)', () => {
  it('a 0-0 draw resets the streak to 0, deleting it restores 4', async () => {
    const { app, publisher, relay } = await makeTestApp();
    const created = await request(app).post('/api/v1/matches').set(admin).send(draw).expect(201);
    let tracker = await request(app).get('/api/v1/tracker');
    expect(tracker.body.losingStreak).toBe(0);
    expect(tracker.body.recent[0]).toMatchObject({ matchday: 9, outcome: 'D' });

    await relay.flush();
    const pushed = publisher.sent.filter((s) => s.event === SUMMARY_EVENT).at(-1);
    expect(pushed?.data).toMatchObject({ losingStreak: 0 });

    await request(app).delete(`/api/v1/matches/${created.body.match.id}`).set(admin).expect(204);
    tracker = await request(app).get('/api/v1/tracker');
    expect(tracker.body.losingStreak).toBe(4);
  });

  it('a corrected score (draw → loss) extends the streak', async () => {
    const { app } = await makeTestApp();
    const created = await request(app).post('/api/v1/matches').set(admin).send(draw).expect(201);
    const patched = await request(app)
      .patch(`/api/v1/matches/${created.body.match.id}`)
      .set(admin)
      .send({ awayGoals: 2 })
      .expect(200);
    expect(patched.body.match).toMatchObject({ homeGoals: 0, awayGoals: 2 });
    const tracker = await request(app).get('/api/v1/tracker');
    expect(tracker.body.losingStreak).toBe(5);
    expect(tracker.body.longestLosingStreak).toBe(5);
  });

  it('an Idempotency-Key replay returns the first result with 200', async () => {
    const { app } = await makeTestApp();
    const key = 'a1b2c3d4-e5f6-4711-8000-000000000001';
    const first = await request(app).post('/api/v1/matches').set(admin).set('Idempotency-Key', key).send(draw).expect(201);
    const second = await request(app).post('/api/v1/matches').set(admin).set('Idempotency-Key', key).send(draw).expect(200);
    expect(second.headers['idempotent-replayed']).toBe('true');
    expect(second.body.match.id).toBe(first.body.match.id);
    const list = await request(app).get('/api/v1/matches');
    expect(list.body.matches).toHaveLength(41);
  });

  it('a reused key with another score is a 409', async () => {
    const { app } = await makeTestApp();
    const key = 'a1b2c3d4-e5f6-4711-8000-000000000002';
    await request(app).post('/api/v1/matches').set(admin).set('Idempotency-Key', key).send(draw).expect(201);
    const res = await request(app).post('/api/v1/matches').set(admin).set('Idempotency-Key', key).send({ ...draw, homeGoals: 2 }).expect(409);
    expect(res.body.error.code).toBe('conflict');
  });

  it('rejects a bad Idempotency-Key and a duplicate fixture', async () => {
    const { app } = await makeTestApp();
    await request(app).post('/api/v1/matches').set(admin).set('Idempotency-Key', 'no').send(draw).expect(400);
    await request(app).post('/api/v1/matches').set(admin).send(draw).expect(201);
    await request(app).post('/api/v1/matches').set(admin).send(draw).expect(409);
  });

  it('validates the body with Zod and lists the issues', async () => {
    const { app } = await makeTestApp();
    const res = await request(app)
      .post('/api/v1/matches')
      .set(admin)
      .send({ ...draw, awayTeam: 'Man Dan FC', homeGoals: -2 })
      .expect(400);
    expect(res.body.error.code).toBe('invalid_request');
    const paths = res.body.error.issues.map((i: { path: string }) => i.path);
    expect(paths).toContain('homeGoals');
  });

  it('returns 400 for malformed JSON and 413-ish for huge bodies', async () => {
    const { app } = await makeTestApp();
    await request(app).post('/api/v1/matches').set(admin).set('Content-Type', 'application/json').send('{"matchday": ').expect(400);
    const big = await request(app).post('/api/v1/matches').set(admin).send({ ...draw, pad: 'x'.repeat(20_000) });
    expect(big.status).toBe(413);
  });

  it('PATCH and DELETE on a missing match are 404', async () => {
    const { app } = await makeTestApp();
    await request(app).patch('/api/v1/matches/missing').set(admin).send({ homeGoals: 1 }).expect(404);
    await request(app).delete('/api/v1/matches/missing').set(admin).expect(404);
  });

  it('rate-limits writes per client', async () => {
    const { app } = await makeTestApp({ writeRateLimitPerMin: 2 });
    await request(app).delete('/api/v1/matches/a').set(admin).expect(404);
    await request(app).delete('/api/v1/matches/b').set(admin).expect(404);
    const res = await request(app).delete('/api/v1/matches/c').set(admin).expect(429);
    expect(res.body.error.code).toBe('rate_limited');
  });
});

describe('fan reaction stories', () => {
  async function latestMatchId(app: Parameters<typeof request>[0]) {
    const res = await request(app).get('/api/v1/matches');
    return res.body.matches[0].id as string;
  }

  it('lets a signed-in fan post one story per match', async () => {
    const { app, publisher, relay } = await makeTestApp();
    const matchId = await latestMatchId(app);
    await request(app).post('/api/v1/reactions').send({ matchId, mood: 'furious', text: 'Again?!' }).expect(401);
    const res = await request(app).post('/api/v1/reactions').set(fan).send({ matchId, mood: 'furious', text: 'Again?!' }).expect(201);
    expect(res.body.reaction).toMatchObject({ matchId, mood: 'furious', text: 'Again?!', authorName: 'Loyal Fan' });
    expect(res.body.reaction.authorUid).toBeUndefined();
    await request(app).post('/api/v1/reactions').set(fan).send({ matchId, mood: 'hopeful', text: 'Twice' }).expect(409);

    await relay.flush();
    const pushed = publisher.sent.find((s) => s.event === REACTION_EVENT);
    expect(pushed?.data).toMatchObject({ text: 'Again?!' });
    expect(pushed?.data).not.toHaveProperty('authorUid');
  });

  it('lists stories newest first, optionally per match', async () => {
    const { app } = await makeTestApp();
    const matchId = await latestMatchId(app);
    await request(app).post('/api/v1/reactions').set(fan).send({ matchId, mood: 'heartbroken', text: 'first' }).expect(201);
    await new Promise((r) => setTimeout(r, 5));
    await request(app).post('/api/v1/reactions').set('Authorization', 'Bearer fan2-token').send({ matchId, mood: 'hopeful', text: 'second' }).expect(201);
    const all = await request(app).get('/api/v1/reactions').expect(200);
    expect(all.body.reactions.map((r: { text: string }) => r.text)).toEqual(['second', 'first']);
    expect(all.body.reactions[0].authorName).toBe('Fan');
    const one = await request(app).get(`/api/v1/reactions?matchId=${matchId}&limit=1`).expect(200);
    expect(one.body.reactions).toHaveLength(1);
    await request(app).get('/api/v1/reactions?limit=0').expect(400);
  });

  it('rejects a story for an unknown match and invalid text', async () => {
    const { app } = await makeTestApp();
    await request(app).post('/api/v1/reactions').set(fan).send({ matchId: 'missing', mood: 'proud', text: 'hi' }).expect(404);
    const matchId = await latestMatchId(app);
    await request(app).post('/api/v1/reactions').set(fan).send({ matchId, mood: 'proud', text: '' }).expect(400);
  });
});
