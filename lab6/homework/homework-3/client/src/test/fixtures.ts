// Shared fixtures for component and hook tests.
import type { Api } from '../lib/api';
import type { AuthAdapter } from '../lib/auth';
import type { Reaction, StandingRow, TrackerSummary } from '../lib/schemas';

export const TEAM = 'Man Dan FC';

const row = (position: number, team: string, points: number, form: StandingRow['form'] = []): StandingRow => ({
  position,
  team,
  played: 8,
  won: Math.floor(points / 3),
  drawn: points % 3,
  lost: 8 - Math.floor(points / 3) - (points % 3),
  goalsFor: 8,
  goalsAgainst: 10,
  goalDifference: -2,
  points,
  form,
});

export function makeSummary(over: Partial<TrackerSummary> = {}): TrackerSummary {
  const standings = [
    ...Array.from({ length: 8 }, (_, i) => row(i + 1, `Club ${i + 1}`, 22 - i * 2)),
    row(9, TEAM, 6, ['W', 'L', 'L', 'L', 'L']),
    row(10, 'Quy Nhon Kites', 2),
  ];
  return {
    team: TEAM,
    teamsCount: 10,
    played: 8,
    losingStreak: 4,
    longestLosingStreak: 4,
    position: 9,
    previousPosition: 8,
    positionChange: -1,
    secondFromBottom: { team: TEAM, points: 6 },
    isSecondFromBottom: true,
    pointsAboveSecondFromBottom: 0,
    pointsAboveBottom: 4,
    standings,
    recent: [
      { id: 'm8', matchday: 8, opponent: 'Hanoi Comets', venue: 'away', goalsFor: 0, goalsAgainst: 3, outcome: 'L', playedAt: '2026-09-26T12:00:00.000Z' },
      { id: 'm7', matchday: 7, opponent: 'Da Nang Gulls', venue: 'home', goalsFor: 0, goalsAgainst: 1, outcome: 'L', playedAt: '2026-09-19T12:00:00.000Z' },
    ],
    generatedAt: new Date().toISOString(),
    version: 100,
    ...over,
  };
}

export function makeReaction(over: Partial<Reaction> = {}): Reaction {
  return {
    id: 'r1',
    matchId: 'm8',
    authorName: 'Loyal Fan',
    mood: 'furious',
    text: 'Four in a row. Again.',
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    ...over,
  };
}

export function fakeApi(over: Partial<Api> = {}): Api {
  return {
    getTracker: () => Promise.resolve(makeSummary()),
    listReactions: () => Promise.resolve([makeReaction()]),
    postReaction: (input) => Promise.resolve(makeReaction({ id: 'new', ...input })),
    createMatch: (input) => Promise.resolve({ id: 'x', ...input }),
    me: () => Promise.resolve({ uid: 'fan', name: 'Fan', isAdmin: false }),
    ...over,
  };
}

export function signedInAuth(uid = 'fan'): AuthAdapter {
  return {
    kind: 'dev',
    onChange(listener) {
      listener({ uid, email: null });
      return () => undefined;
    },
    signIn: () => Promise.resolve(),
    signOut: () => Promise.resolve(),
    getToken: () => Promise.resolve(`dev:${uid}`),
  };
}
