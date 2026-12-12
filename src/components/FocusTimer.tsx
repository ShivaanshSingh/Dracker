import React, { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Timer, X } from 'lucide-react';
import { Task } from '../types';

interface FocusTimerProps {
  task: Task;
  onComplete: (id: string) => void;
  onClose: () => void;
}

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusTimer: React.FC<FocusTimerProps> = ({
  task,
  onComplete,
  onClose,
}) => {
  const initialSeconds = (task.estimateMinutes ?? 25) * 60;
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    setSecondsLeft((task.estimateMinutes ?? 25) * 60);
    setIsRunning(true);
  }, [task.id, task.estimateMinutes]);

  useEffect(() => {
    if (!isRunning || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, secondsLeft]);

  const progress =
    initialSeconds > 0
      ? Math.min(100, Math.max(0, ((initialSeconds - secondsLeft) / initialSeconds) * 100))
      : 100;

  return (
    <div className="glass-panel rounded-3xl border-accent/30 p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent/15 text-accent">
            <Timer className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
              Chronograph Active
            </p>
            <p className="truncate text-base font-semibold text-neutral-900 dark:text-[#F2F1ED]">
              {task.title}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Exit focus mode"
          className="glass-pill rounded-xl p-2 text-neutral-400 transition hover:text-neutral-700 dark:hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="my-6 text-center">
        <div className="font-mono text-5xl font-bold tracking-tight tabular-nums text-neutral-900 sm:text-6xl dark:text-[#F2F1ED]">
          {formatSeconds(secondsLeft)}
        </div>
        <p className="mt-1.5 font-mono text-xs text-neutral-500 dark:text-neutral-400">
          {secondsLeft === 0
            ? 'Session complete'
            : isRunning
            ? 'Running · Stay on target'
            : 'Paused'}
        </p>
      </div>

      <div className="mb-5 h-1.5 w-full overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
        <div
          className="h-full rounded-full bg-accent transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setIsRunning((prev) => !prev)}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-white shadow-md shadow-accent/25 transition hover:bg-accent-hover"
        >
          {isRunning ? (
            <>
              <Pause className="h-4 w-4" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              {secondsLeft === 0 ? 'Done' : 'Resume'}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setSecondsLeft(initialSeconds);
            setIsRunning(false);
          }}
          aria-label="Reset timer"
          className="glass-pill inline-flex items-center justify-center gap-1.5 rounded-2xl px-3 py-3 text-sm font-semibold text-neutral-700 transition hover:bg-black/5 dark:text-neutral-200 dark:hover:bg-white/10"
        >
          <RotateCcw className="h-4 w-4" />
          Reset
        </button>

        <button
          type="button"
          onClick={() => {
            onComplete(task.id);
            onClose();
          }}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/15 px-3 py-3 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-500/25 dark:text-emerald-300"
        >
          <CheckCircle2 className="h-4 w-4" />
          Done
        </button>
      </div>
    </div>
  );
};
