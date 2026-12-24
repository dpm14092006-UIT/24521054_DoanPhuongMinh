// Pure league logic. Streak and table are always derived from the stored results,
// never kept as counters, so a corrected or deleted result can never leave a stale streak.
import type { MatchResult, Outcome, StandingRow, TeamMatchView, TrackerSummary } from './types.js';

export const POINTS: Record<Outcome, number> = { W: 3, D: 1, L: 0 };

/** Chronological order: kick-off time first, then matchday, then id for a stable sort. */
export function sortChronologically(results: readonly MatchResult[]): MatchResult[] {
  return [...results].sort(
    (a, b) =>
      a.playedAt.getTime() - b.playedAt.getTime() ||
      a.matchday - b.matchday ||
      a.id.localeCompare(b.id),
  );
}

export function involves(team: string, m: MatchResult): boolean {
  return m.homeTeam === team || m.awayTeam === team;
}

/** Outcome of a match from one team's point of view. Throws if the team did not play. */
export function outcomeFor(team: string, m: MatchResult): Outcome {
  if (!involves(team, m)) throw new Error(`${team} did not play match ${m.id}`);
  const isHome = m.homeTeam === team;
  const scored = isHome ? m.homeGoals : m.awayGoals;
  const conceded = isHome ? m.awayGoals : m.homeGoals;
  if (scored > conceded) return 'W';
  if (scored < conceded) return 'L';
  return 'D';
}

export function teamOutcomes(team: string, results: readonly MatchResult[]): Outcome[] {
  return sortChronologically(results)
    .filter((m) => involves(team, m))
    .map((m) => outcomeFor(team, m));
}

/** Consecutive defeats counted back from the latest match. A draw or a win ends it. */
export function currentLosingStreak(team: string, results: readonly MatchResult[]): number {
  const outcomes = teamOutcomes(team, results);
  let streak = 0;
  for (let i = outcomes.length - 1; i >= 0 && outcomes[i] === 'L'; i--) streak++;
  return streak;
}

/** Longest run of consecutive defeats anywhere in the season. */
export function longestLosingStreak(team: string, results: readonly MatchResult[]): number {
  let longest = 0;
  let run = 0;
  for (const o of teamOutcomes(team, results)) {
    run = o === 'L' ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

/** Every team that appears in a result, plus any extra teams (e.g. clubs yet to play). */
export function teamsOf(results: readonly MatchResult[], extra: readonly string[] = []): string[] {
  const set = new Set(extra);
  for (const m of results) {
    set.add(m.homeTeam);
    set.add(m.awayTeam);
  }
  return [...set];
}

/**
 * League table. Tie-breaks: points, goal difference, goals scored, then name (A→Z)
 * so the order is deterministic.
 */
export function computeStandings(
  results: readonly MatchResult[],
  extraTeams: readonly string[] = [],
): StandingRow[] {
  const ordered = sortChronologically(results);
  const rows = new Map<string, Omit<StandingRow, 'position'>>();
  for (const team of teamsOf(ordered, extraTeams)) {
    rows.set(team, {
      team,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
      form: [],
    });
  }
  for (const m of ordered) {
    for (const team of [m.homeTeam, m.awayTeam]) {
      const row = rows.get(team);
      if (!row) continue;
      const isHome = team === m.homeTeam;
      const outcome = outcomeFor(team, m);
      row.played++;
      row.goalsFor += isHome ? m.homeGoals : m.awayGoals;
      row.goalsAgainst += isHome ? m.awayGoals : m.homeGoals;
      row.goalDifference = row.goalsFor - row.goalsAgainst;
      row.points += POINTS[outcome];
      if (outcome === 'W') row.won++;
      else if (outcome === 'D') row.drawn++;
      else row.lost++;
      row.form = [...row.form, outcome].slice(-5);
    }
  }
  return [...rows.values()]
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        b.goalsFor - a.goalsFor ||
        a.team.localeCompare(b.team),
    )
    .map((row, i) => ({ ...row, position: i + 1 }));
}

export function teamMatches(team: string, results: readonly MatchResult[]): TeamMatchView[] {
  return sortChronologically(results)
    .filter((m) => involves(team, m))
    .map((m) => {
      const isHome = m.homeTeam === team;
      return {
        id: m.id,
        matchday: m.matchday,
        opponent: isHome ? m.awayTeam : m.homeTeam,
        venue: isHome ? 'home' : 'away',
        goalsFor: isHome ? m.homeGoals : m.awayGoals,
        goalsAgainst: isHome ? m.awayGoals : m.homeGoals,
        outcome: outcomeFor(team, m),
        playedAt: m.playedAt.toISOString(),
      };
    });
}

export interface SummaryOptions {
  /** Teams that should appear in the table even before their first result. */
  leagueTeams?: readonly string[];
  /** How many recent matches of the tracked team to return (newest first). */
  recentLimit?: number;
  now?: Date;
  version?: number;
}

export function buildTrackerSummary(
  team: string,
  results: readonly MatchResult[],
  options: SummaryOptions = {},
): TrackerSummary {
  const { leagueTeams = [], recentLimit = 5, now = new Date(), version = 0 } = options;
  const extra = [...leagueTeams, team];
  const standings = computeStandings(results, extra);
  const teamsCount = standings.length;
  const own = standings.find((r) => r.team === team);
  const position = own?.position ?? null;

  // Table before the tracked team's latest match: drop that one result and rebuild.
  const mine = sortChronologically(results).filter((m) => involves(team, m));
  const latest = mine.at(-1);
  let previousPosition: number | null = null;
  if (latest) {
    const before = computeStandings(
      results.filter((m) => m.id !== latest.id),
      extra,
    );
    previousPosition = before.find((r) => r.team === team)?.position ?? null;
  }
  const positionChange =
    position !== null && previousPosition !== null ? previousPosition - position : 0;

  // 2nd-from-bottom needs at least two teams in the league.
  const sfbRow = teamsCount >= 2 ? standings[teamsCount - 2] : undefined;
  const bottomRow = standings.at(-1);
  const secondFromBottom = sfbRow ? { team: sfbRow.team, points: sfbRow.points } : null;

  return {
    team,
    teamsCount,
    played: own?.played ?? 0,
    losingStreak: currentLosingStreak(team, results),
    longestLosingStreak: longestLosingStreak(team, results),
    position,
    previousPosition,
    positionChange,
    secondFromBottom,
    isSecondFromBottom: secondFromBottom?.team === team,
    pointsAboveSecondFromBottom: own && sfbRow ? own.points - sfbRow.points : null,
    pointsAboveBottom: own && bottomRow ? own.points - bottomRow.points : null,
    standings,
    recent: teamMatches(team, results).reverse().slice(0, recentLimit),
    generatedAt: now.toISOString(),
    version,
  };
}
