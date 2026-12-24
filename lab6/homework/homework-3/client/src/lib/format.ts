// Plain-language text for the dashboard. Kept pure so wording is unit-tested.
import type { Mood, Outcome } from './schemas';

export function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function streakHeadline(n: number): string {
  if (n === 0) return 'No current losing streak';
  if (n === 1) return '1 defeat in a row';
  return `${n} defeats in a row`;
}

export function positionText(team: string, position: number | null, teamsCount: number): string {
  if (position === null) return `${team} has not played yet`;
  return `${team} is ${ordinal(position)} of ${teamsCount}`;
}

export function positionChangeText(change: number, hasPrevious: boolean): string {
  if (!hasPrevious) return 'No earlier position to compare yet';
  if (change === 0) return 'Same place as before the last match';
  const places = Math.abs(change) === 1 ? 'place' : 'places';
  return change > 0 ? `Up ${change} ${places} since the last match` : `Down ${Math.abs(change)} ${places} since the last match`;
}

export function secondFromBottomText(
  team: string,
  isSecondFromBottom: boolean,
  gap: number | null,
  sfbTeam: string | null,
): string {
  if (gap === null || sfbTeam === null) return 'Not enough teams for a relegation line yet';
  if (isSecondFromBottom) return `${team} is 2nd from bottom`;
  const pts = Math.abs(gap) === 1 ? 'point' : 'points';
  if (gap > 0) return `${gap} ${pts} above 2nd-from-bottom ${sfbTeam}`;
  if (gap < 0) return `${Math.abs(gap)} ${pts} below 2nd-from-bottom ${sfbTeam}`;
  return `Level on points with 2nd-from-bottom ${sfbTeam}`;
}

export function bottomGapText(gap: number | null): string {
  if (gap === null) return '';
  if (gap === 0) return 'Level on points with the bottom club';
  const pts = Math.abs(gap) === 1 ? 'point' : 'points';
  return `${gap} ${pts} clear of the bottom club`;
}

export const OUTCOME_LABEL: Record<Outcome, string> = { W: 'Win', D: 'Draw', L: 'Defeat' };

export const MOOD_LABEL: Record<Mood, string> = {
  furious: 'Furious',
  heartbroken: 'Heartbroken',
  hopeful: 'Hopeful',
  proud: 'Proud',
};

export const MOOD_ICON: Record<Mood, string> = { furious: '😡', heartbroken: '💔', hopeful: '🤞', proud: '🦁' };

export function scoreLine(goalsFor: number, goalsAgainst: number): string {
  return `${goalsFor}–${goalsAgainst}`;
}

/** "2 minutes ago" style text; falls back to a date after a week. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((now.getTime() - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return rtf.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 7) return rtf.format(-days, 'day');
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** datetime-local value ("2026-10-03T19:00") → ISO with the browser's offset. */
export function localInputToIso(value: string): string {
  return new Date(value).toISOString();
}
