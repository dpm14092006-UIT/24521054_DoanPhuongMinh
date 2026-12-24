// Shared domain types for the Man Dan FC tracker.

export type Outcome = 'W' | 'D' | 'L';

/** A stored match result between two league teams. */
export interface MatchResult {
  id: string;
  matchday: number;
  homeTeam: string;
  awayTeam: string;
  homeGoals: number;
  awayGoals: number;
  playedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface StandingRow {
  position: number;
  team: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  /** Last five outcomes, oldest first. */
  form: Outcome[];
}

export interface TeamMatchView {
  id: string;
  matchday: number;
  opponent: string;
  venue: 'home' | 'away';
  goalsFor: number;
  goalsAgainst: number;
  outcome: Outcome;
  playedAt: string;
}

export interface TrackerSummary {
  team: string;
  teamsCount: number;
  played: number;
  losingStreak: number;
  longestLosingStreak: number;
  position: number | null;
  /** Position before the team's latest match, null when it has played fewer than one match. */
  previousPosition: number | null;
  /** Positive = climbed, negative = dropped, since the team's latest match. */
  positionChange: number;
  secondFromBottom: { team: string; points: number } | null;
  isSecondFromBottom: boolean;
  /** Tracked team points minus the 2nd-from-bottom team's points (0 when it is that team). */
  pointsAboveSecondFromBottom: number | null;
  /** Points between the tracked team and the bottom team. */
  pointsAboveBottom: number | null;
  standings: StandingRow[];
  recent: TeamMatchView[];
  generatedAt: string;
  /** Monotonic counter that the client uses to drop stale realtime deltas. */
  version: number;
}
