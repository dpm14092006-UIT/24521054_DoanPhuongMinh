import { describe, expect, it } from 'vitest';
import {
  buildTrackerSummary,
  computeStandings,
  currentLosingStreak,
  longestLosingStreak,
  outcomeFor,
  sortChronologically,
  teamOutcomes,
} from '../src/domain/league.js';
import { DEMO_SEASON, LEAGUE_TEAMS } from '../src/seed/demoSeason.js';
import { match, seq_, T } from './helpers.js';

describe('losing streak edges', () => {
  it('is 0 with no matches', () => {
    expect(currentLosingStreak(T, [])).toBe(0);
    expect(longestLosingStreak(T, [])).toBe(0);
  });

  it('counts a single defeat', () => {
    expect(currentLosingStreak(T, seq_('L'))).toBe(1);
  });

  it('counts consecutive defeats back from the latest match', () => {
    expect(currentLosingStreak(T, seq_('WDLLL'))).toBe(3);
  });

  it('a draw ends the streak', () => {
    expect(currentLosingStreak(T, seq_('LLLD'))).toBe(0);
  });

  it('a win ends the streak', () => {
    expect(currentLosingStreak(T, seq_('LLLW'))).toBe(0);
  });

  it('only the latest run counts, the longest run is kept separately', () => {
    const r = seq_('LLLWLL');
    expect(currentLosingStreak(T, r)).toBe(2);
    expect(longestLosingStreak(T, r)).toBe(3);
  });

  it('every match lost: current equals longest', () => {
    const r = seq_('LLLLLLLL');
    expect(currentLosingStreak(T, r)).toBe(8);
    expect(longestLosingStreak(T, r)).toBe(8);
  });

  it('does not depend on input order (results entered late or out of order)', () => {
    const r = seq_('WLLL');
    expect(currentLosingStreak(T, [...r].reverse())).toBe(3);
    expect(currentLosingStreak(T, [r[2]!, r[0]!, r[3]!, r[1]!])).toBe(3);
  });

  it('uses matchday to order two results with the same kick-off time', () => {
    const same = new Date(Date.UTC(2026, 9, 1));
    const lossMd2 = match(2, T, 'A FC', 0, 2, same);
    const winMd1 = match(1, T, 'B FC', 3, 0, same);
    expect(currentLosingStreak(T, [lossMd2, winMd1])).toBe(1);
  });

  it('a corrected late result (loss turned into a draw) resets the streak', () => {
    const r = seq_('WLLL');
    const corrected = r.map((m, i) => (i === 3 ? { ...m, homeGoals: 1, awayGoals: 1 } : m));
    expect(currentLosingStreak(T, corrected)).toBe(0);
  });

  it('deleting the latest result restores the previous streak', () => {
    const r = seq_('WLLLD');
    expect(currentLosingStreak(T, r)).toBe(0);
    expect(currentLosingStreak(T, r.slice(0, 4))).toBe(3);
  });

  it('counts defeats away from home too', () => {
    const r = [match(1, 'A FC', T, 2, 1), match(2, 'B FC', T, 1, 0)];
    expect(currentLosingStreak(T, r)).toBe(2);
  });

  it('ignores matches between other teams', () => {
    const r = [...seq_('LL'), match(3, 'A FC', 'B FC', 5, 0)];
    expect(currentLosingStreak(T, r)).toBe(2);
    expect(teamOutcomes(T, r)).toEqual(['L', 'L']);
  });
});

describe('outcomeFor', () => {
  it('reads the result from each side', () => {
    const m = match(1, 'A FC', 'B FC', 2, 1);
    expect(outcomeFor('A FC', m)).toBe('W');
    expect(outcomeFor('B FC', m)).toBe('L');
    expect(outcomeFor('A FC', match(1, 'A FC', 'B FC', 0, 0))).toBe('D');
  });

  it('throws for a team that did not play', () => {
    expect(() => outcomeFor('C FC', match(1, 'A FC', 'B FC', 1, 0))).toThrow(/did not play/);
  });
});

describe('standings', () => {
  it('awards 3/1/0 points and tracks goals', () => {
    const table = computeStandings([match(1, 'A FC', 'B FC', 2, 0), match(2, 'B FC', 'A FC', 1, 1)]);
    expect(table[0]).toMatchObject({ team: 'A FC', points: 4, won: 1, drawn: 1, goalsFor: 3, goalsAgainst: 1, goalDifference: 2, position: 1 });
    expect(table[1]).toMatchObject({ team: 'B FC', points: 1, lost: 1, position: 2 });
  });

  it('breaks ties by goal difference, then goals scored, then name', () => {
    const table = computeStandings([
      match(1, 'A FC', 'X FC', 3, 0), // A: 3 pts, GD +3, GF 3
      match(1, 'B FC', 'Y FC', 4, 1), // B: 3 pts, GD +3, GF 4
      match(1, 'C FC', 'Z FC', 1, 0), // C: 3 pts, GD +1
      match(1, 'D FC', 'W FC', 1, 0), // D: same as C → name order
    ]);
    expect(table.slice(0, 4).map((r) => r.team)).toEqual(['B FC', 'A FC', 'C FC', 'D FC']);
  });

  it('keeps the last five outcomes as form, oldest first', () => {
    const table = computeStandings(seq_('WWLLDLW'));
    expect(table.find((r) => r.team === T)?.form).toEqual(['L', 'L', 'D', 'L', 'W']);
  });

  it('lists teams with no results yet at zero points', () => {
    const table = computeStandings([], ['A FC', 'B FC']);
    expect(table.map((r) => [r.team, r.points, r.played])).toEqual([
      ['A FC', 0, 0],
      ['B FC', 0, 0],
    ]);
  });

  it('sorts chronologically without mutating the input', () => {
    const r = seq_('WL').reverse();
    const copy = [...r];
    sortChronologically(r);
    expect(r).toEqual(copy);
  });
});

describe('tracker summary: 2nd-from-bottom delta', () => {
  const results = [
    match(1, 'A FC', 'B FC', 1, 0),
    match(1, T, 'C FC', 0, 0),
    match(2, 'A FC', 'C FC', 2, 0),
    match(2, 'B FC', T, 3, 1),
  ];

  it('reports position, 2nd-from-bottom team and the points gap', () => {
    const s = buildTrackerSummary(T, results, { now: new Date('2026-12-19T00:00:00Z'), version: 7 });
    // A 6, then B 3 / T 1 / C 1 → T vs C: equal points, T GD -2 vs C GD -2, GF T 1 vs C 0
    expect(s.standings.map((r) => r.team)).toEqual(['A FC', 'B FC', T, 'C FC']);
    expect(s.position).toBe(3);
    expect(s.teamsCount).toBe(4);
    expect(s.isSecondFromBottom).toBe(true);
    expect(s.secondFromBottom).toEqual({ team: T, points: 1 });
    expect(s.pointsAboveSecondFromBottom).toBe(0);
    expect(s.pointsAboveBottom).toBe(0);
    expect(s.losingStreak).toBe(1);
    expect(s.generatedAt).toBe('2026-12-19T00:00:00.000Z');
    expect(s.version).toBe(7);
  });

  it('reports the place change caused by the latest match', () => {
    // Before T lost to B, the table was A 6, T 1, C 1, B 0 → T was 2nd, now 3rd.
    const s = buildTrackerSummary(T, results);
    expect(s.previousPosition).toBe(2);
    expect(s.positionChange).toBe(-1);
  });

  it('reports a climb as a positive change', () => {
    const s = buildTrackerSummary(T, [...results, match(3, T, 'A FC', 5, 0)]);
    expect(s.positionChange).toBeGreaterThan(0);
    expect(s.losingStreak).toBe(0);
  });

  it('shows the gap when the team is above the 2nd-from-bottom place', () => {
    const s = buildTrackerSummary(T, [...results, match(3, T, 'C FC', 2, 0)]);
    expect(s.isSecondFromBottom).toBe(false);
    expect(s.pointsAboveSecondFromBottom).toBeGreaterThan(0);
  });

  it('returns newest-first recent matches from the team view', () => {
    const s = buildTrackerSummary(T, results, { recentLimit: 1 });
    expect(s.recent).toHaveLength(1);
    expect(s.recent[0]).toMatchObject({ matchday: 2, opponent: 'B FC', venue: 'away', goalsFor: 1, goalsAgainst: 3, outcome: 'L' });
  });

  it('handles a team with no results yet', () => {
    const s = buildTrackerSummary(T, [], { leagueTeams: ['A FC', 'B FC'] });
    expect(s.played).toBe(0);
    expect(s.losingStreak).toBe(0);
    expect(s.previousPosition).toBeNull();
    expect(s.positionChange).toBe(0);
    expect(s.teamsCount).toBe(3);
  });

  it('has no 2nd-from-bottom in a one-team league', () => {
    const s = buildTrackerSummary(T, []);
    expect(s.secondFromBottom).toBeNull();
    expect(s.isSecondFromBottom).toBe(false);
    expect(s.pointsAboveSecondFromBottom).toBeNull();
  });
});

describe('demo season', () => {
  const results = DEMO_SEASON.map((m, i) => ({ ...m, id: `d${i}`, createdAt: m.playedAt, updatedAt: m.playedAt }));

  it('has 40 results over 8 matchdays for 10 clubs', () => {
    expect(results).toHaveLength(40);
    expect(new Set(results.map((m) => m.matchday)).size).toBe(8);
    expect(computeStandings(results, LEAGUE_TEAMS).every((r) => r.played === 8)).toBe(true);
  });

  it('leaves Man Dan FC 9th of 10 on a 4-game losing streak', () => {
    const s = buildTrackerSummary(T, results, { leagueTeams: LEAGUE_TEAMS });
    expect(s.position).toBe(9);
    expect(s.teamsCount).toBe(10);
    expect(s.isSecondFromBottom).toBe(true);
    expect(s.losingStreak).toBe(4);
    expect(s.longestLosingStreak).toBe(4);
  });

  it('a 0-0 draw on matchday 9 resets the streak to 0', () => {
    const draw = match(9, T, 'Quy Nhon Kites', 0, 0, new Date(Date.UTC(2026, 9, 3, 12)));
    expect(buildTrackerSummary(T, [...results, draw]).losingStreak).toBe(0);
  });
});
