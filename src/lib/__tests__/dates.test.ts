import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatLocalDateKey,
  getDaysDifference,
  getNextDayKey,
  getPastDays,
  getPreviousDayKey,
  getRelativeDayLabel,
  getTodayDateString,
  parseLocalDateKey,
} from '../dates';

describe('dates utilities', () => {
  it('formats and parses local date keys consistently', () => {
    const date = new Date(2026, 5, 14, 15, 30, 0);
    const key = formatLocalDateKey(date);
    expect(key).toBe('2026-06-14');

    const parsed = parseLocalDateKey(key);
    expect(parsed.getFullYear()).toBe(2026);
    expect(parsed.getMonth()).toBe(5);
    expect(parsed.getDate()).toBe(14);
    expect(parsed.getHours()).toBe(0);
  });

  it('calculates previous, next, and added days across month/year boundaries', () => {
    expect(getPreviousDayKey('2026-01-01')).toBe('2025-12-31');
    expect(getNextDayKey('2026-02-28')).toBe('2026-03-01');
    expect(formatLocalDateKey(addDays('2024-02-28', 1))).toBe('2024-02-29');
    expect(getDaysDifference('2026-03-05', '2026-03-01')).toBe(4);
  });

  it('returns past days ordered oldest to newest ending with today', () => {
    const today = getTodayDateString();
    const past = getPastDays(7);
    expect(past).toHaveLength(7);
    expect(past[past.length - 1]).toBe(today);
    expect(getDaysDifference(past[6], past[0])).toBe(6);
  });

  it('formats relative labels for today, yesterday, and tomorrow', () => {
    const today = getTodayDateString();
    expect(getRelativeDayLabel(today)).toBe('Today');
    expect(getRelativeDayLabel(getPreviousDayKey(today))).toBe('Yesterday');
    expect(getRelativeDayLabel(getNextDayKey(today))).toBe('Tomorrow');
  });
});
