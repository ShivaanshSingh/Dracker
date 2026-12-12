import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  Flag,
  History as HistoryIcon,
} from 'lucide-react';
import { DailyState } from '../hooks/useDailyState';
import { buildDayRecord, isDayComplete } from '../lib/streaks';
import { formatDisplayDate, getRelativeDayLabel } from '../lib/dates';
import { DayRecord } from '../types';

interface HistoryViewProps {
  daily: DailyState;
}

type HistoryFilter = 'all' | 'complete' | 'incomplete';

export const HistoryView: React.FC<HistoryViewProps> = ({ daily }) => {
  const { history, todayTasks, currentDate, settings } = daily;
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [expandedDates, setExpandedDates] = useState<Record<string, boolean>>({});

  const records = useMemo(() => {
    const merged: Record<string, DayRecord> = { ...history };
    if (todayTasks.length > 0) {
      merged[currentDate] = buildDayRecord(
        currentDate,
        todayTasks,
        settings.minTasksForStreak
      );
    }

    return Object.values(merged)
      .map((rec) => ({
        ...rec,
        isComplete: isDayComplete(rec, settings.minTasksForStreak),
      }))
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((rec) => {
        if (filter === 'complete') return rec.isComplete;
        if (filter === 'incomplete') return !rec.isComplete;
        return true;
      });
  }, [history, todayTasks, currentDate, settings.minTasksForStreak, filter]);

  const toggleExpand = (date: string) => {
    setExpandedDates((prev) => ({ ...prev, [date]: !prev[date] }));
  };

  return (
    <div className="space-y-6">
      <div className="glass-panel flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white">
            Daily Log
          </h2>
          <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
            Review past days and inspect task completion across your timeline.
          </p>
        </div>

        <div className="glass-pill inline-flex rounded-2xl p-1.5">
          {(['all', 'complete', 'incomplete'] as const).map((key) => {
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`relative rounded-xl px-4 py-2 text-sm font-semibold capitalize transition-colors ${
                  active
                    ? 'text-white dark:text-[#040F16]'
                    : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="history-filter-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[#001242] shadow-sm dark:bg-[#0094C6]"
                  />
                )}
                <span
                  className={`relative z-10 ${
                    active ? 'text-white dark:text-[#040F16]' : ''
                  }`}
                >
                  {key}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {records.length === 0 ? (
        <div className="glass-card rounded-3xl border-dashed px-8 py-16 text-center sm:py-20">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-accent/10 text-accent">
            <HistoryIcon className="h-8 w-8" />
          </div>
          <p className="text-xl font-semibold text-neutral-900 dark:text-white">
            No history entries yet
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-neutral-500 sm:text-base dark:text-neutral-400">
            Completed and past days will appear here automatically as you plan and finish tasks.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {records.map((rec) => {
            const isExpanded = !!expandedDates[rec.date];
            const relative = getRelativeDayLabel(rec.date);
            const fullDate = formatDisplayDate(rec.date, {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const pct =
              rec.totalCount > 0
                ? Math.round((rec.completedCount / rec.totalCount) * 100)
                : 0;

            return (
              <div
                key={rec.date}
                className="glass-panel overflow-hidden rounded-3xl transition"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(rec.date)}
                  className="flex w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-black/[0.02] sm:p-6 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-neutral-500 dark:text-neutral-300">
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="text-lg font-bold text-neutral-900 dark:text-white">
                          {relative}
                        </span>
                        {relative !== fullDate && (
                          <span className="text-sm text-neutral-400">
                            {fullDate}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
                        {rec.completedCount} of {rec.totalCount}{' '}
                        {rec.totalCount === 1 ? 'task' : 'tasks'} completed ({pct}%)
                      </p>
                    </div>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${
                      rec.isComplete
                        ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                        : 'glass-pill text-neutral-500 dark:text-neutral-300'
                    }`}
                  >
                    {rec.isComplete ? 'Complete' : 'Partial'}
                  </span>
                </button>

                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="space-y-2.5 border-t border-black/5 px-5 py-4 sm:px-6 dark:border-white/10">
                        {rec.tasks.map((task) => (
                          <div
                            key={task.id}
                            className="glass-card flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              {task.completed ? (
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-accent" />
                              ) : (
                                <Circle className="h-4 w-4 shrink-0 text-neutral-300 dark:text-neutral-600" />
                              )}
                              <span
                                className={`truncate font-medium ${
                                  task.completed
                                    ? 'text-neutral-400 line-through dark:text-neutral-500'
                                    : 'text-neutral-900 dark:text-white'
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-2.5 shrink-0 text-xs text-neutral-400">
                              {task.priority === 'high' && (
                                <Flag className="h-3.5 w-3.5 text-[#0094C6]" />
                              )}
                              {task.estimateMinutes && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {task.estimateMinutes}m
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
