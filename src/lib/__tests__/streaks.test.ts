import { describe, expect, it } from 'vitest';
import {
  buildDayRecord,
  buildHeatmapData,
  computeStreaks,
  isDayComplete,
} from '../streaks';
import { getPreviousDayKey, getTodayDateString } from '../dates';
import { DayRecord, Task } from '../../types';

function makeTask(id: string, completed: boolean): Task {
  return {
    id,
    title: `Task ${id}`,
    completed,
    priority: 'normal',
    createdAt: 1000,
    completedAt: completed ? 2000 : undefined,
  };
}

describe('streaks utilities', () => {
  it('validates day completion against minTasks and task completion', () => {
    const empty = buildDayRecord('2026-06-01', [], 1);
    expect(isDayComplete(empty, 1)).toBe(false);

    const partial = buildDayRecord(
      '2026-06-01',
      [makeTask('1', true), makeTask('2', false)],
      1
    );
    expect(isDayComplete(partial, 1)).toBe(false);

    const belowMin = buildDayRecord('2026-06-01', [makeTask('1', true)], 2);
    expect(isDayComplete(belowMin, 2)).toBe(false);

    const complete = buildDayRecord(
      '2026-06-01',
      [makeTask('1', true), makeTask('2', true)],
      2
    );
    expect(isDayComplete(complete, 2)).toBe(true);
  });

  it('computes current and longest streaks accurately', () => {
    const today = getTodayDateString();
    const d1 = getPreviousDayKey(today);
    const d2 = getPreviousDayKey(d1);
    const d3 = getPreviousDayKey(d2);

    const history: Record<string, DayRecord> = {
      [d3]: buildDayRecord(d3, [makeTask('a', true)], 1),
      [d2]: buildDayRecord(d2, [makeTask('b', true)], 1),
      [d1]: buildDayRecord(d1, [makeTask('c', true)], 1),
    };

    // Today has no tasks yet -> current streak from yesterday is 3
    const beforeToday = computeStreaks(history, [], 1);
    expect(beforeToday.currentStreak).toBe(3);
    expect(beforeToday.longestStreak).toBe(3);
    expect(beforeToday.isTodayCompleted).toBe(false);

    // Today completed -> streak becomes 4
    const withToday = computeStreaks(history, [makeTask('d', true)], 1);
    expect(withToday.currentStreak).toBe(4);
    expect(withToday.longestStreak).toBe(4);
    expect(withToday.totalCompletedDays).toBe(4);
    expect(withToday.totalCompletedTasks).toBe(4);
    expect(withToday.isTodayCompleted).toBe(true);
  });

  it('builds 12-week heatmap data with expected levels', () => {
    const today = getTodayDateString();
    const tasks = [
      makeTask('1', true),
      makeTask('2', true),
      makeTask('3', true),
      makeTask('4', true),
      makeTask('5', true),
    ];
    const cells = buildHeatmapData({}, tasks, 1, 12);
    expect(cells).toHaveLength(84);
    const last = cells[cells.length - 1];
    expect(last.date).toBe(today);
    expect(last.isComplete).toBe(true);
    expect(last.level).toBe(3);
  });
});
