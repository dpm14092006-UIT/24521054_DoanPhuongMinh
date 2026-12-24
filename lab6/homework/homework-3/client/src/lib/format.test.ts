import { describe, expect, it } from 'vitest';
import {
  bottomGapText,
  ordinal,
  positionChangeText,
  positionText,
  secondFromBottomText,
  streakHeadline,
  timeAgo,
} from './format';

describe('format', () => {
  it.each([
    [1, '1st'], [2, '2nd'], [3, '3rd'], [4, '4th'], [9, '9th'], [11, '11th'], [12, '12th'], [13, '13th'], [21, '21st'], [22, '22nd'], [111, '111th'],
  ])('ordinal(%i) = %s', (n, text) => {
    expect(ordinal(n)).toBe(text);
  });

  it('describes the streak with singular and plural', () => {
    expect(streakHeadline(0)).toBe('No current losing streak');
    expect(streakHeadline(1)).toBe('1 defeat in a row');
    expect(streakHeadline(4)).toBe('4 defeats in a row');
  });

  it('describes the table position and its change', () => {
    expect(positionText('Man Dan FC', 9, 10)).toBe('Man Dan FC is 9th of 10');
    expect(positionText('Man Dan FC', null, 10)).toBe('Man Dan FC has not played yet');
    expect(positionChangeText(-1, true)).toBe('Down 1 place since the last match');
    expect(positionChangeText(2, true)).toBe('Up 2 places since the last match');
    expect(positionChangeText(0, true)).toBe('Same place as before the last match');
    expect(positionChangeText(0, false)).toBe('No earlier position to compare yet');
  });

  it('describes the 2nd-from-bottom gap', () => {
    expect(secondFromBottomText('Man Dan FC', true, 0, 'Man Dan FC')).toBe('Man Dan FC is 2nd from bottom');
    expect(secondFromBottomText('Man Dan FC', false, 1, 'Vung Tau Tides')).toBe('1 point above 2nd-from-bottom Vung Tau Tides');
    expect(secondFromBottomText('Man Dan FC', false, 3, 'Vung Tau Tides')).toBe('3 points above 2nd-from-bottom Vung Tau Tides');
    expect(secondFromBottomText('Man Dan FC', false, -2, 'Vung Tau Tides')).toBe('2 points below 2nd-from-bottom Vung Tau Tides');
    expect(secondFromBottomText('Man Dan FC', false, 0, 'Vung Tau Tides')).toBe('Level on points with 2nd-from-bottom Vung Tau Tides');
    expect(secondFromBottomText('Man Dan FC', false, null, null)).toMatch(/Not enough teams/);
    expect(bottomGapText(4)).toBe('4 points clear of the bottom club');
    expect(bottomGapText(0)).toBe('Level on points with the bottom club');
    expect(bottomGapText(null)).toBe('');
  });

  it('formats relative times', () => {
    const now = new Date('2026-12-19T10:00:00Z');
    expect(timeAgo('2026-12-19T09:59:40Z', now)).toBe('just now');
    expect(timeAgo('2026-12-19T09:55:00Z', now)).toBe('5 minutes ago');
    expect(timeAgo('2026-12-19T07:00:00Z', now)).toBe('3 hours ago');
    expect(timeAgo('2026-12-17T10:00:00Z', now)).toBe('2 days ago');
    expect(timeAgo('2026-11-01T10:00:00Z', now)).toBe('1 Nov 2026');
  });
});
