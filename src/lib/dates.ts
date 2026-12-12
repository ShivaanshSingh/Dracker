/**
 * Pure, timezone-safe date utility functions.
 * All dates are handled using the local timezone of the browser.
 */

/**
 * Format a Date object to "YYYY-MM-DD" using LOCAL time.
 * Avoids UTC shift issues that occur with .toISOString().
 */
export function formatLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Get today's date key in "YYYY-MM-DD" (local time).
 */
export function getTodayDateString(): string {
  return formatLocalDateKey(new Date());
}

/**
 * Convert "YYYY-MM-DD" into a Date object set to local midnight.
 */
export function parseLocalDateKey(dateKey: string): Date {
  const [yearStr, monthStr, dayStr] = dateKey.split('-');
  const year = parseInt(yearStr, 10);
  const month = parseInt(monthStr, 10) - 1;
  const day = parseInt(dayStr, 10);
  return new Date(year, month, day, 0, 0, 0, 0);
}

/**
 * Add (or subtract) days from a given date or date key.
 * Returns a Date object.
 */
export function addDays(date: Date | string, days: number): Date {
  const baseDate = typeof date === 'string' ? parseLocalDateKey(date) : new Date(date.getTime());
  const result = new Date(baseDate.getTime());
  result.setDate(result.getDate() + days);
  return result;
}

/**
 * Get the date key of the day before the given date key.
 */
export function getPreviousDayKey(dateKey: string): string {
  return formatLocalDateKey(addDays(dateKey, -1));
}

/**
 * Get the date key of the day after the given date key.
 */
export function getNextDayKey(dateKey: string): string {
  return formatLocalDateKey(addDays(dateKey, 1));
}

/**
 * Get an array of the past N days' date keys (including today).
 * Ordered from oldest to newest.
 */
export function getPastDays(count: number): string[] {
  const today = new Date();
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(formatLocalDateKey(d));
  }
  return days;
}

/**
 * Format a date key for display, e.g. "Mon, Jun 14" or "Monday, June 14".
 */
export function formatDisplayDate(dateKey: string, options?: Intl.DateTimeFormatOptions): string {
  const date = parseLocalDateKey(dateKey);
  const defaultOptions: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  };
  return date.toLocaleDateString(undefined, options || defaultOptions);
}

/**
 * Get a human-friendly relative label for a date key.
 */
export function getRelativeDayLabel(dateKey: string): string {
  const today = getTodayDateString();
  if (dateKey === today) return 'Today';
  if (dateKey === getPreviousDayKey(today)) return 'Yesterday';
  if (dateKey === getNextDayKey(today)) return 'Tomorrow';
  return formatDisplayDate(dateKey);
}

/**
 * Get the number of days difference between two date keys.
 */
export function getDaysDifference(laterKey: string, earlierKey: string): number {
  const later = parseLocalDateKey(laterKey).getTime();
  const earlier = parseLocalDateKey(earlierKey).getTime();
  return Math.round((later - earlier) / (1000 * 60 * 60 * 24));
}
