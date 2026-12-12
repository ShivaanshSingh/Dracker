import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clock,
  Compass,
  Flag,
  GripVertical,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Timer,
  Trash2,
} from 'lucide-react';
import { DailyState } from '../hooks/useDailyState';
import { Priority, Task } from '../types';
import { FocusTimer } from './FocusTimer';

interface TodayViewProps {
  daily: DailyState;
}

const ESTIMATE_PRESETS = [15, 30, 45, 60];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Morning briefing';
  if (hour < 17) return 'Afternoon execution';
  return 'Evening wrap-up';
}

export const TodayView: React.FC<TodayViewProps> = ({ daily }) => {
  const {
    todayTasks,
    settings,
    streaks,
    hasPendingRollover,
    rolloverTasks,
    addTask,
    updateTask,
    deleteTask,
    toggleTask,
    reorderTask,
    moveTask,
    clearCompletedTasks,
    acceptRollover,
    dismissRollover,
  } = daily;

  const [title, setTitle] = useState('');
  const [estimateMinutes, setEstimateMinutes] = useState<number | undefined>(undefined);
  const [priority, setPriority] = useState<Priority>('normal');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editingEstimate, setEditingEstimate] = useState<string>('');
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);

  const focusedTask = useMemo(
    () => todayTasks.find((t) => t.id === focusedTaskId && !t.completed) ?? null,
    [todayTasks, focusedTaskId]
  );

  const nextIncompleteTask = useMemo(
    () => todayTasks.find((t) => !t.completed) ?? null,
    [todayTasks]
  );

  useEffect(() => {
    if (focusedTaskId && !focusedTask) {
      setFocusedTaskId(null);
    }
  }, [focusedTaskId, focusedTask]);

  const completedCount = useMemo(
    () => todayTasks.filter((t) => t.completed).length,
    [todayTasks]
  );
  const totalCount = todayTasks.length;
  const remainingMinutes = useMemo(
    () =>
      todayTasks
        .filter((t) => !t.completed)
        .reduce((sum, t) => sum + (t.estimateMinutes ?? 0), 0),
    [todayTasks]
  );

  const completionPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference - (completionPct / 100) * ringCircumference;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask(title, estimateMinutes, priority);
    setTitle('');
    setEstimateMinutes(undefined);
    setPriority('normal');
    inputRef.current?.focus();
  };

  const startEditing = (task: Task) => {
    setEditingId(task.id);
    setEditingTitle(task.title);
    setEditingEstimate(task.estimateMinutes ? String(task.estimateMinutes) : '');
  };

  const commitEdit = (id: string) => {
    const trimmed = editingTitle.trim();
    if (trimmed) {
      const parsedEst = parseInt(editingEstimate, 10);
      updateTask(id, {
        title: trimmed,
        estimateMinutes:
          !Number.isNaN(parsedEst) && parsedEst > 0 ? parsedEst : undefined,
      });
    }
    setEditingId(null);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingTitle('');
    setEditingEstimate('');
  };

  const formatMinutes = (mins: number) => {
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  // Precompute 24 perimeter dial ticks for precision watch dial
  const dialTicks = useMemo(
    () =>
      Array.from({ length: 24 }, (_, idx) => {
        const angle = (idx / 24) * Math.PI * 2 - Math.PI / 2;
        const r1 = 68;
        const r2 = idx % 6 === 0 ? 74 : 71;
        return {
          x1: 78 + r1 * Math.cos(angle),
          y1: 78 + r1 * Math.sin(angle),
          x2: 78 + r2 * Math.cos(angle),
          y2: 78 + r2 * Math.sin(angle),
          major: idx % 6 === 0,
        };
      }),
    []
  );

  return (
    <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
      {/* Main Task Workspace */}
      <div className="space-y-5 lg:col-span-8">
        {hasPendingRollover && rolloverTasks.length > 0 && (
          <div className="glass-panel rounded-3xl border-[#0094C6]/35 bg-[#0094C6]/10 p-5 sm:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-base font-semibold text-[#040F16] dark:text-[#E8F6FC]">
                  Carry over {rolloverTasks.length} unfinished{' '}
                  {rolloverTasks.length === 1 ? 'task' : 'tasks'}?
                </p>
                <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-300">
                  {rolloverTasks
                    .slice(0, 3)
                    .map((t) => t.title)
                    .join(', ')}
                  {rolloverTasks.length > 3 ? ` +${rolloverTasks.length - 3} more` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={dismissRollover}
                  className="glass-pill rounded-2xl px-4 py-2.5 text-sm font-semibold text-neutral-700 transition hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={acceptRollover}
                  className="rounded-2xl bg-accent px-5 py-2.5 text-sm font-semibold text-onAccent shadow-md shadow-accent/25 transition hover:bg-accent-hover"
                >
                  Add to Today
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Editorial Section Strip + Command Composer */}
        <form
          onSubmit={handleSubmit}
          className="glass-panel rounded-3xl p-5 sm:p-6"
        >
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-neutral-400 dark:text-neutral-500">
              {getTimeGreeting()}
            </span>
            <span className="font-mono text-[11px] text-neutral-400 dark:text-neutral-500">
              Press Enter to capture
            </span>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <input
              ref={inputRef}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Write your next deliberate action..."
              aria-label="New task title"
              className="flex-1 bg-transparent px-1 py-2 text-lg font-medium text-[#040F16] placeholder:text-[#5A7A8C] focus:outline-none sm:text-xl dark:text-[#E8F6FC] dark:placeholder:text-[#5C8CA3]"
            />
            <button
              type="submit"
              disabled={!title.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#005E7C] px-6 py-3 text-sm font-semibold text-white shadow-md shadow-[#005E7C]/25 transition hover:bg-[#001242] disabled:cursor-not-allowed disabled:opacity-45 sm:text-base dark:bg-[#0094C6] dark:text-[#040F16] dark:shadow-[#0094C6]/25 dark:hover:bg-[#26B2E0]"
            >
              <Plus className="h-5 w-5" />
              Add Task
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 dark:text-neutral-400">
                <Clock className="h-4 w-4" />
                Block:
              </span>
              {ESTIMATE_PRESETS.map((mins) => {
                const active = estimateMinutes === mins;
                return (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setEstimateMinutes(active ? undefined : mins)}
                    className={`rounded-xl px-3.5 py-1.5 font-mono text-xs font-semibold transition sm:text-sm ${
                      active
                        ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                        : 'glass-pill text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPriority((p) => (p === 'normal' ? 'high' : 'normal'))}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition sm:text-sm ${
                priority === 'high'
                  ? 'border border-accent/40 bg-accent/15 text-accent'
                  : 'glass-pill text-neutral-600 hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white'
              }`}
            >
              <Flag className="h-3.5 w-3.5" />
              {priority === 'high' ? 'High Priority' : 'Standard'}
            </button>
          </div>
        </form>

        {/* Task List */}
        {todayTasks.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="glass-card rounded-3xl border-dashed px-8 py-16 text-center sm:py-20"
          >
            <div className="glass-pill mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl text-[#005E7C] dark:text-[#0094C6]">
              <Compass className="h-8 w-8" />
            </div>
            <p className="text-xl font-semibold tracking-tight text-[#040F16] dark:text-[#E8F6FC]">
              An uncluttered horizon
            </p>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#005E7C] sm:text-base dark:text-[#98CFE2]">
              Define the few tasks that matter today, assign a focus block, and execute without noise.
            </p>
          </motion.div>
        ) : (
          <div className="space-y-3">
            <AnimatePresence initial={false}>
              {todayTasks.map((task, index) => {
                const isEditing = editingId === task.id;
                const isFocused = focusedTaskId === task.id;

                return (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 12, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.16 } }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  >
                    <div
                      draggable={!isEditing}
                      onDragStart={() => setDragIndex(index)}
                      onDragOver={(e) => {
                        e.preventDefault();
                      }}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== index) {
                          moveTask(dragIndex, index);
                        }
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={`glass-card group flex items-start gap-3.5 rounded-3xl p-4 transition-all duration-200 sm:p-5 ${
                        isFocused
                          ? 'border-accent/60 ring-2 ring-accent/25'
                          : 'hover:-translate-y-0.5 hover:border-black/15 dark:hover:border-white/15'
                      } ${dragIndex === index ? 'opacity-50' : ''}`}
                    >
                      <span
                        className="mt-1.5 hidden cursor-grab text-neutral-300 transition group-hover:text-neutral-400 sm:inline-flex dark:text-neutral-600"
                        title="Drag to reorder"
                      >
                        <GripVertical className="h-5 w-5" />
                      </span>

                      <button
                        type="button"
                        onClick={() => toggleTask(task.id)}
                        aria-label={
                          task.completed
                            ? `Mark "${task.title}" incomplete`
                            : `Mark "${task.title}" complete`
                        }
                        className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                          task.completed
                            ? 'border-accent bg-accent text-onAccent shadow-sm shadow-accent/30'
                            : 'border-[#005E7C]/35 hover:border-accent dark:border-[#0094C6]/40'
                        }`}
                      >
                        {task.completed && (
                          <motion.span
                            initial={{ scale: 0.4, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                          >
                            <Check className="h-4 w-4 stroke-[3]" />
                          </motion.span>
                        )}
                      </button>

                      <div className="min-w-0 flex-1 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex flex-wrap items-center gap-2.5">
                              <input
                                type="text"
                                value={editingTitle}
                                onChange={(e) => setEditingTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit(task.id);
                                  if (e.key === 'Escape') cancelEdit();
                                }}
                                autoFocus
                                className="glass-pill min-w-[160px] flex-1 rounded-xl px-3.5 py-2 text-base font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-accent/40 dark:text-white"
                              />
                              <input
                                type="number"
                                min={1}
                                max={480}
                                placeholder="min"
                                value={editingEstimate}
                                onChange={(e) => setEditingEstimate(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') commitEdit(task.id);
                                  if (e.key === 'Escape') cancelEdit();
                                }}
                                className="glass-pill w-20 rounded-xl px-3 py-2 font-mono text-base font-medium text-neutral-800 focus:outline-none focus:ring-2 focus:ring-accent/40 sm:text-sm dark:text-neutral-100"
                              />
                              <button
                                type="button"
                                onClick={() => commitEdit(task.id)}
                                className="rounded-xl bg-accent px-4 py-2 text-sm font-semibold text-onAccent shadow-sm shadow-accent/25"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={cancelEdit}
                                className="rounded-xl px-3 py-2 text-sm font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                onDoubleClick={() => startEditing(task)}
                                className={`text-base font-semibold leading-snug break-words sm:text-lg ${
                                  task.completed
                                    ? 'text-[#5A7A8C] line-through dark:text-[#5C8CA3]'
                                    : 'text-[#040F16] dark:text-[#E8F6FC]'
                                }`}
                              >
                                {task.title}
                              </span>
                              {task.priority === 'high' && !task.completed && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-accent/35 bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">
                                  <Flag className="h-3 w-3" />
                                  Priority
                                </span>
                              )}
                              {task.estimateMinutes && (
                                <span className="glass-pill inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                                  <Clock className="h-3 w-3" />
                                  {task.estimateMinutes}m
                                </span>
                              )}
                            </div>
                          )}
                        </div>

                        {!isEditing && (
                          <div className="flex shrink-0 items-center justify-end gap-0.5 opacity-100 transition sm:gap-1 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                            {!task.completed && (
                              <button
                                type="button"
                                onClick={() =>
                                  setFocusedTaskId((prev) =>
                                    prev === task.id ? null : task.id
                                  )
                                }
                                title="Focus on this task"
                                aria-label={`Focus on "${task.title}"`}
                                className={`rounded-xl p-2 transition ${
                                  isFocused
                                    ? 'bg-accent text-onAccent shadow-sm shadow-accent/30'
                                    : 'text-[#5A7A8C] hover:bg-[#0094C6]/10 hover:text-accent dark:text-[#5C8CA3] dark:hover:bg-[#0094C6]/15'
                                }`}
                              >
                                <Play className="h-4 w-4" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                updateTask(task.id, {
                                  priority: task.priority === 'high' ? 'normal' : 'high',
                                })
                              }
                              title="Toggle priority"
                              aria-label={`Toggle priority for "${task.title}"`}
                              className={`rounded-xl p-2 transition ${
                                task.priority === 'high'
                                  ? 'text-accent hover:bg-black/5 dark:hover:bg-white/10'
                                  : 'text-neutral-400 hover:bg-black/5 hover:text-neutral-800 dark:hover:bg-white/10 dark:hover:text-white'
                              }`}
                            >
                              <Flag className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => reorderTask(task.id, 'up')}
                              disabled={index === 0}
                              title="Move up"
                              aria-label={`Move "${task.title}" up`}
                              className="rounded-xl p-2 text-neutral-400 transition hover:bg-black/5 hover:text-neutral-800 disabled:opacity-25 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <ArrowUp className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => reorderTask(task.id, 'down')}
                              disabled={index === todayTasks.length - 1}
                              title="Move down"
                              aria-label={`Move "${task.title}" down`}
                              className="rounded-xl p-2 text-neutral-400 transition hover:bg-black/5 hover:text-neutral-800 disabled:opacity-25 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <ArrowDown className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => startEditing(task)}
                              title="Edit task"
                              aria-label={`Edit "${task.title}"`}
                              className="rounded-xl p-2 text-neutral-400 transition hover:bg-black/5 hover:text-neutral-800 dark:hover:bg-white/10 dark:hover:text-white"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() => deleteTask(task.id)}
                              title="Delete task"
                              aria-label={`Delete "${task.title}"`}
                              className="rounded-xl p-2 text-neutral-400 transition hover:bg-red-500/15 hover:text-red-500"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {completedCount > 0 && (
              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={clearCompletedTasks}
                  className="glass-pill rounded-xl px-4 py-2 text-sm font-semibold text-neutral-600 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
                >
                  Clear {completedCount} completed
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Precision Instrument Column */}
      <aside className="space-y-6 lg:col-span-4">
        {/* Swiss Precision Dracker Dial */}
        <div className="glass-panel rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-neutral-500 dark:text-neutral-400">
              Execution Dial
            </h2>
            {streaks.isTodayCompleted && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-600 dark:text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                Complete
              </span>
            )}
          </div>

          <div className="my-5 flex items-center justify-center">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg className="h-full w-full" viewBox="0 0 156 156">
                {/* 24 Precision Watch Ticks */}
                {dialTicks.map((tick, idx) => (
                  <line
                    key={idx}
                    x1={tick.x1}
                    y1={tick.y1}
                    x2={tick.x2}
                    y2={tick.y2}
                    stroke="currentColor"
                    strokeWidth={tick.major ? 1.75 : 1}
                    strokeLinecap="round"
                    className={
                      tick.major
                        ? 'text-neutral-400 dark:text-neutral-500'
                        : 'text-neutral-300 dark:text-neutral-700'
                    }
                  />
                ))}

                <g transform="rotate(-90 78 78)">
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="9"
                    className="stroke-black/5 dark:stroke-white/10"
                  />
                  <circle
                    cx="78"
                    cy="78"
                    r={ringRadius}
                    fill="none"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className={`transition-all duration-500 ${
                      streaks.isTodayCompleted
                        ? 'stroke-[#0094C6] dark:stroke-[#0094C6]'
                        : 'stroke-[#005E7C] dark:stroke-[#98CFE2]'
                    }`}
                  />
                </g>
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-[#040F16] dark:text-[#E8F6FC]">
                  {completionPct}%
                </span>
                <span className="font-mono text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                  {completedCount}/{totalCount} done
                </span>
              </div>
            </div>
          </div>

          <p className="text-center text-sm font-medium text-neutral-600 dark:text-neutral-300">
            {totalCount === 0
              ? `Plan at least ${settings.minTasksForStreak} ${
                  settings.minTasksForStreak === 1 ? 'task' : 'tasks'
                } to start today's streak.`
              : totalCount < settings.minTasksForStreak
              ? `Add ${settings.minTasksForStreak - totalCount} more ${
                  settings.minTasksForStreak - totalCount === 1 ? 'task' : 'tasks'
                } to qualify.`
              : streaks.isTodayCompleted
              ? 'Every planned task for today is complete.'
              : 'Complete all remaining tasks to lock in today.'}
          </p>

          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="glass-card rounded-2xl p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                Remaining
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#040F16] dark:text-[#E8F6FC]">
                {remainingMinutes > 0 ? formatMinutes(remainingMinutes) : '—'}
              </p>
            </div>
            <div className="glass-card rounded-2xl p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-neutral-400">
                Streak Goal
              </p>
              <p className="mt-1 font-mono text-lg font-bold tabular-nums text-[#040F16] dark:text-[#E8F6FC]">
                {settings.minTasksForStreak}{' '}
                {settings.minTasksForStreak === 1 ? 'task' : 'tasks'}
              </p>
            </div>
          </div>
        </div>

        {/* Focus Chronograph Card */}
        <AnimatePresence mode="wait">
          {focusedTask ? (
            <motion.div
              key={`focus-${focusedTask.id}`}
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <FocusTimer
                task={focusedTask}
                onComplete={toggleTask}
                onClose={() => setFocusedTaskId(null)}
              />
            </motion.div>
          ) : (
            <motion.div
              key="focus-idle"
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="glass-panel rounded-3xl p-6"
            >
              <div className="flex items-center gap-3">
                <span className="glass-pill flex h-11 w-11 items-center justify-center rounded-2xl text-[#005E7C] dark:text-[#0094C6]">
                  <Timer className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-base font-semibold text-[#040F16] dark:text-[#E8F6FC]">
                    Focus Chronograph
                  </h2>
                  <p className="text-xs text-[#005E7C] dark:text-[#98CFE2]">
                    Single-task countdown timer
                  </p>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#005E7C] dark:text-[#98CFE2]">
                {nextIncompleteTask
                  ? `Ready to dive into "${nextIncompleteTask.title}"?`
                  : 'Add a task to start a dedicated focus timer session.'}
              </p>

              {nextIncompleteTask && (
                <button
                  type="button"
                  onClick={() => setFocusedTaskId(nextIncompleteTask.id)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-[#001242] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#005E7C] dark:bg-[#0094C6] dark:text-[#040F16] dark:hover:bg-[#26B2E0]"
                >
                  <Play className="h-4 w-4 text-[#0094C6] dark:text-[#040F16]" />
                  Start Focus ({nextIncompleteTask.estimateMinutes ?? 25}m)
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </aside>
    </div>
  );
};
