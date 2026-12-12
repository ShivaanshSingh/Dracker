import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CheckCircle2, Flame, Trophy } from 'lucide-react';
import { DailyState } from '../hooks/useDailyState';
import { buildHeatmapData, HeatmapCell } from '../lib/streaks';
import { formatDisplayDate, parseLocalDateKey } from '../lib/dates';

interface StreaksViewProps {
  daily: DailyState;
}

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const StreaksView: React.FC<StreaksViewProps> = ({ daily }) => {
  const { history, todayTasks, settings, streaks } = daily;
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const cells = useMemo(
    () => buildHeatmapData(history, todayTasks, settings.minTasksForStreak, 12),
    [history, todayTasks, settings.minTasksForStreak]
  );

  // Align cells into weekday columns (Sun=0 .. Sat=6)
  const columns = useMemo(() => {
    if (cells.length === 0) return [];
    const firstDayOfWeek = parseLocalDateKey(cells[0].date).getDay();
    const padded: (HeatmapCell | null)[] = [
      ...Array<null>(firstDayOfWeek).fill(null),
      ...cells,
    ];
    const cols: (HeatmapCell | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      const col = padded.slice(i, i + 7);
      while (col.length < 7) col.push(null);
      cols.push(col);
    }
    return cols;
  }, [cells]);

  const getLevelClass = (level: HeatmapCell['level']) => {
    switch (level) {
      case 0:
        return 'bg-[#005E7C]/[0.10] dark:bg-[#0094C6]/[0.10]';
      case 1:
        return 'bg-[#0094C6]/35 dark:bg-[#005E7C]/65';
      case 2:
        return 'bg-[#005E7C]/80 shadow-sm shadow-[#005E7C]/20 dark:bg-[#0094C6]/75 dark:shadow-[#0094C6]/20';
      case 3:
        return 'bg-[#001242] shadow-md shadow-[#001242]/25 dark:bg-[#0094C6] dark:shadow-[#0094C6]/35';
    }
  };

  const stats = [
    {
      label: 'Current Streak',
      value: `${streaks.currentStreak}`,
      unit: streaks.currentStreak === 1 ? 'day' : 'days',
      icon: Flame,
      accent: 'text-[#005E7C] bg-[#0094C6]/15 dark:text-[#0094C6] dark:bg-[#0094C6]/20',
    },
    {
      label: 'Longest Streak',
      value: `${streaks.longestStreak}`,
      unit: streaks.longestStreak === 1 ? 'day' : 'days',
      icon: Trophy,
      accent: 'text-[#001242] bg-[#005E7C]/15 dark:text-[#98CFE2] dark:bg-[#005E7C]/35',
    },
    {
      label: 'Completed Days',
      value: `${streaks.totalCompletedDays}`,
      unit: streaks.totalCompletedDays === 1 ? 'day' : 'days',
      icon: CalendarCheck2,
      accent: 'text-[#005E7C] bg-[#001242]/10 dark:text-[#E8F6FC] dark:bg-[#001242]/80',
    },
    {
      label: 'Tasks Done',
      value: `${streaks.totalCompletedTasks}`,
      unit: streaks.totalCompletedTasks === 1 ? 'task' : 'tasks',
      icon: CheckCircle2,
      accent: 'text-accent bg-accent/15',
    },
  ];

  return (
    <div className="space-y-7">
      {/* Big Bento Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="glass-panel rounded-3xl p-4 transition hover:-translate-y-0.5 sm:p-6"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-neutral-500 sm:text-sm dark:text-neutral-400">
                  {stat.label}
                </span>
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl sm:h-11 sm:w-11 ${stat.accent}`}
                >
                  <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1.5 sm:mt-4 sm:gap-2">
                <span className="text-3xl font-bold tracking-tight tabular-nums text-neutral-900 sm:text-5xl dark:text-white">
                  {stat.value}
                </span>
                <span className="text-xs font-medium text-neutral-400 sm:text-sm">
                  {stat.unit}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* 12-Week Consistency Heatmap */}
      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
              12-Week Consistency
            </h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              {hoveredCell
                ? `${formatDisplayDate(hoveredCell.date)}: ${
                    hoveredCell.totalCount === 0
                      ? 'No tasks planned'
                      : `${hoveredCell.completedCount}/${hoveredCell.totalCount} completed${
                          hoveredCell.isComplete ? ' · Complete' : ''
                        }`
                  }`
                : 'Hover any square to inspect your daily execution.'}
            </p>
          </div>

          <div className="glass-pill flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-medium text-[#005E7C] dark:text-[#98CFE2]">
            <span>Less</span>
            <span className="h-3.5 w-3.5 rounded-[4px] bg-[#005E7C]/[0.10] dark:bg-[#0094C6]/[0.10]" />
            <span className="h-3.5 w-3.5 rounded-[4px] bg-[#0094C6]/35 dark:bg-[#005E7C]/65" />
            <span className="h-3.5 w-3.5 rounded-[4px] bg-[#005E7C]/80 dark:bg-[#0094C6]/75" />
            <span className="h-3.5 w-3.5 rounded-[4px] bg-[#001242] dark:bg-[#0094C6]" />
            <span>More</span>
          </div>
        </div>

        <div className="mt-6 overflow-x-auto pb-2">
          <div className="inline-flex min-w-full items-start justify-between gap-2 sm:gap-3">
            <div className="grid grid-rows-7 gap-1 pr-1.5 text-[10px] font-medium leading-none text-neutral-400 sm:gap-2 sm:pr-2 sm:text-xs">
              {WEEKDAY_LABELS.map((day, idx) => (
                <div key={day} className="flex h-4 items-center sm:h-6 lg:h-7">
                  {idx % 2 === 1 ? day : ''}
                </div>
              ))}
            </div>

            <div className="flex flex-1 justify-between gap-1 sm:gap-2">
              {columns.map((col, colIdx) => (
                <div key={colIdx} className="grid grid-rows-7 gap-1 sm:gap-2">
                  {col.map((cell, rowIdx) => {
                    if (!cell) {
                      return (
                        <div
                          key={`empty-${colIdx}-${rowIdx}`}
                          className="h-4 w-4 sm:h-6 sm:w-6 lg:h-7 lg:w-7"
                        />
                      );
                    }
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onClick={() => setHoveredCell(cell)}
                        onMouseEnter={() => setHoveredCell(cell)}
                        onMouseLeave={() => setHoveredCell(null)}
                        onFocus={() => setHoveredCell(cell)}
                        onBlur={() => setHoveredCell(null)}
                        aria-label={`${formatDisplayDate(cell.date)}: ${cell.completedCount} of ${cell.totalCount} tasks completed`}
                        className={`h-4 w-4 rounded-[4px] transition-transform hover:scale-110 focus:outline-none focus:ring-2 focus:ring-accent/50 sm:h-6 sm:w-6 sm:rounded-lg lg:h-7 lg:w-7 ${getLevelClass(
                          cell.level
                        )}`}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-black/5 pt-4 text-sm text-neutral-500 dark:border-white/10 dark:text-neutral-400">
          Streak rule: plan at least{' '}
          <span className="font-semibold text-neutral-800 dark:text-white">
            {settings.minTasksForStreak}{' '}
            {settings.minTasksForStreak === 1 ? 'task' : 'tasks'}
          </span>{' '}
          and complete every planned task in the day.
        </p>
      </div>
    </div>
  );
};
