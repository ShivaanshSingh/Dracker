import { DayRecord, StreakInfo, Task } from '../types';
import {
  getTodayDateString,
  getPreviousDayKey,
  parseLocalDateKey,
  formatLocalDateKey,
  addDays,
} from './dates';

/**
 * Determine whether a given day qualifies as a "complete" day for streak purposes.
 * Rules:
 * 1. There must be at least `minTasks` planned tasks.
 * 2. Every planned task must be completed.
 */
export function isDayComplete(record: DayRecord | undefined, minTasks: number): boolean {
  if (!record) return false;
  if (record.tasks.length < minTasks) return false;
  if (record.tasks.length === 0) return false;
  return record.tasks.every((task) => task.completed);
}

/**
 * Build a DayRecord from a list of tasks and a date.
 */
export function buildDayRecord(date: string, tasks: Task[], minTasks: number): DayRecord {
  const completedCount = tasks.filter((t) => t.completed).length;
  return {
    date,
    tasks: [...tasks],
    completedCount,
    totalCount: tasks.length,
    isComplete: isDayComplete({ date, tasks, completedCount, totalCount: tasks.length, isComplete: false }, minTasks),
  };
}

/**
 * Compute current streak, longest streak, and related statistics
 * purely from stored history + today's tasks.
 */
export function computeStreaks(
  history: Record<string, DayRecord>,
  todayTasks: Task[],
  minTasks: number
): StreakInfo {
  const today = getTodayDateString();

  // Merge history with today's live state
  const allDays: Record<string, DayRecord> = { ...history };
  if (todayTasks.length > 0) {
    allDays[today] = buildDayRecord(today, todayTasks, minTasks);
  }

  // Get sorted list of date keys that have records
  const dateKeys = Object.keys(allDays).sort();

  // Compute total completed days & tasks
  let totalCompletedDays = 0;
  let totalCompletedTasks = 0;
  for (const key of dateKeys) {
    const record = allDays[key];
    totalCompletedTasks += record.completedCount;
    if (isDayComplete(record, minTasks)) {
      totalCompletedDays++;
    }
  }

  const isTodayCompleted = isDayComplete(allDays[today], minTasks);

  // --- Compute Longest Streak ---
  // Walk through sorted dates, tracking consecutive complete days
  let longestStreak = 0;
  let runningStreak = 0;
  let prevDate: string | null = null;

  for (const key of dateKeys) {
    const record = allDays[key];
    if (isDayComplete(record, minTasks)) {
      if (prevDate && isConsecutiveDay(prevDate, key)) {
        runningStreak++;
      } else {
        runningStreak = 1;
      }
      longestStreak = Math.max(longestStreak, runningStreak);
      prevDate = key;
    } else {
      // A planned-but-incomplete day breaks the chain
      runningStreak = 0;
      prevDate = null;
    }
  }

  // --- Compute Current Streak ---
  // Start from today (or yesterday if today has no data yet) and walk backwards
  let currentStreak = 0;
  let checkDate: string;

  if (allDays[today]) {
    if (isDayComplete(allDays[today], minTasks)) {
      // Today is complete — count it and walk back
      currentStreak = 1;
      checkDate = getPreviousDayKey(today);
    } else {
      // Today is planned but not yet complete — streak from yesterday
      currentStreak = 0;
      checkDate = getPreviousDayKey(today);
    }
  } else {
    // No tasks today yet — start checking from yesterday
    currentStreak = 0;
    checkDate = getPreviousDayKey(today);
  }

  while (allDays[checkDate]) {
    const record = allDays[checkDate];
    if (isDayComplete(record, minTasks)) {
      currentStreak++;
      checkDate = getPreviousDayKey(checkDate);
    } else {
      // Incomplete day breaks streak
      break;
    }
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    totalCompletedDays,
    totalCompletedTasks,
    isTodayCompleted,
  };
}

/**
 * Check whether two date keys represent consecutive calendar days.
 */
function isConsecutiveDay(earlierKey: string, laterKey: string): boolean {
  const earlier = parseLocalDateKey(earlierKey);
  const expected = addDays(earlier, 1);
  return formatLocalDateKey(expected) === laterKey;
}

/**
 * Get the heatmap data for the past 12 weeks (84 days).
 * Returns an array of objects suitable for rendering the grid.
 */
export interface HeatmapCell {
  date: string;
  level: 0 | 1 | 2 | 3; // 0=empty, 1=partial, 2=complete, 3=perfect+
  completedCount: number;
  totalCount: number;
  isComplete: boolean;
}

export function buildHeatmapData(
  history: Record<string, DayRecord>,
  todayTasks: Task[],
  minTasks: number,
  weeks: number = 12
): HeatmapCell[] {
  const today = getTodayDateString();
  const allDays: Record<string, DayRecord> = { ...history };
  if (todayTasks.length > 0) {
    allDays[today] = buildDayRecord(today, todayTasks, minTasks);
  }

  const totalDays = weeks * 7;
  const cells: HeatmapCell[] = [];

  // Align so the grid ends on today, starting from the beginning of the week
  const todayDate = parseLocalDateKey(today);
  const dayOfWeek = todayDate.getDay(); // 0=Sun
  const startDate = addDays(todayDate, -(totalDays - 1) - (6 - dayOfWeek) + (6 - dayOfWeek));

  for (let i = totalDays - 1; i >= 0; i--) {
    const date = addDays(todayDate, -i);
    const key = formatLocalDateKey(date);
    const record = allDays[key];
    let level: 0 | 1 | 2 | 3 = 0;
    let completedCount = 0;
    let totalCount = 0;
    let complete = false;

    if (record) {
      completedCount = record.completedCount;
      totalCount = record.totalCount;
      complete = isDayComplete(record, minTasks);
      if (complete) {
        level = totalCount >= 5 ? 3 : 2;
      } else if (completedCount > 0) {
        level = 1;
      }
    }

    cells.push({ date: key, level, completedCount, totalCount, isComplete: complete });
  }

  // Suppress unused variable warning for startDate (kept for future alignment use)
  void startDate;

  return cells;
}
