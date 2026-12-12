import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AmbientNoiseEngine, NoiseType } from '../lib/ambientNoise';
import { Task } from '../types';

type PomodoroPreset = '25' | '50' | 'custom';
type PomodoroPhase = 'work' | 'break';

interface PomodoroPanelProps {
  focusedTask?: Task | null;
  onCompleteTask?: (id: string) => void;
  onClearFocusedTask?: () => void;
}

const PRESET_DURATIONS: Record<'25' | '50', { work: number; break: number }> = {
  '25': { work: 25, break: 5 },
  '50': { work: 50, break: 10 },
};

function formatClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function clampMinutes(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

export const PomodoroPanel: React.FC<PomodoroPanelProps> = ({
  focusedTask = null,
  onCompleteTask,
  onClearFocusedTask,
}) => {
  const [preset, setPreset] = useState<PomodoroPreset>('25');
  const [customWorkMins, setCustomWorkMins] = useState<number>(35);
  const [customBreakMins, setCustomBreakMins] = useState<number>(7);
  const [phase, setPhase] = useState<PomodoroPhase>('work');
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [sessionsCompleted, setSessionsCompleted] = useState<number>(0);

  const activeDurations = useMemo(() => {
    if (preset === 'custom') {
      return {
        work: clampMinutes(customWorkMins, 1, 180),
        break: clampMinutes(customBreakMins, 1, 60),
      };
    }
    return PRESET_DURATIONS[preset];
  }, [preset, customWorkMins, customBreakMins]);

  const totalPhaseSeconds =
    (phase === 'work' ? activeDurations.work : activeDurations.break) * 60;
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);

  // Sync timer when user selects a task to focus on from Today's task list
  useEffect(() => {
    if (!focusedTask) return;
    const mins = clampMinutes(focusedTask.estimateMinutes ?? 25, 1, 180);
    setPhase('work');
    if (mins === 25) {
      setPreset('25');
    } else if (mins === 50) {
      setPreset('50');
    } else {
      setPreset('custom');
      setCustomWorkMins(mins);
    }
    setSecondsLeft(mins * 60);
    setIsRunning(true);
  }, [focusedTask?.id, focusedTask?.estimateMinutes]);

  // Ambient noise state
  const engineRef = useRef<AmbientNoiseEngine | null>(null);
  const [noiseType, setNoiseType] = useState<NoiseType>('brown');
  const [isNoisePlaying, setIsNoisePlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(50);

  useEffect(() => {
    const engine = new AmbientNoiseEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Countdown tick
  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  // Phase transition when countdown reaches 00:00
  useEffect(() => {
    if (!isRunning || secondsLeft > 0) return;
    engineRef.current?.playCompletionChime();
    if (phase === 'work') {
      setSessionsCompleted((count) => count + 1);
      setPhase('break');
      setSecondsLeft(activeDurations.break * 60);
      // Keep isRunning true so Break auto-starts immediately after Focus finishes
      return;
    }
    setIsRunning(false);
    setPhase('work');
    setSecondsLeft(activeDurations.work * 60);
  }, [isRunning, secondsLeft, phase, activeDurations.work, activeDurations.break]);

  const handleSelectPreset = (nextPreset: PomodoroPreset) => {
    setPreset(nextPreset);
    setIsRunning(false);
    setPhase('work');
    if (nextPreset === 'custom') {
      setSecondsLeft(clampMinutes(customWorkMins, 1, 180) * 60);
    } else {
      setSecondsLeft(PRESET_DURATIONS[nextPreset].work * 60);
    }
  };

  const handleCustomWorkChange = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    const next = Number.isNaN(parsed) ? 1 : clampMinutes(parsed, 1, 180);
    setCustomWorkMins(next);
    if (preset === 'custom' && phase === 'work' && !isRunning) {
      setSecondsLeft(next * 60);
    }
  };

  const handleCustomBreakChange = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    const next = Number.isNaN(parsed) ? 1 : clampMinutes(parsed, 1, 60);
    setCustomBreakMins(next);
    if (preset === 'custom' && phase === 'break' && !isRunning) {
      setSecondsLeft(next * 60);
    }
  };

  const handleSwitchPhase = (nextPhase: PomodoroPhase) => {
    setIsRunning(false);
    setPhase(nextPhase);
    setSecondsLeft(
      (nextPhase === 'work' ? activeDurations.work : activeDurations.break) * 60
    );
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(totalPhaseSeconds);
  };

  const handleToggleNoise = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (isNoisePlaying) {
      engine.pause();
      setIsNoisePlaying(false);
    } else {
      engine.setVolume(volume / 100);
      engine.setMuted(isMuted);
      await engine.play(noiseType);
      setIsNoisePlaying(true);
    }
  };

  const handleSelectNoiseType = (nextType: NoiseType) => {
    setNoiseType(nextType);
    engineRef.current?.setNoiseType(nextType);
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    engineRef.current?.setMuted(nextMuted);
  };

  const handleVolumeChange = (nextVal: number) => {
    const clamped = Math.max(0, Math.min(100, nextVal));
    setVolume(clamped);
    engineRef.current?.setVolume(clamped / 100);
    if (clamped > 0 && isMuted) {
      setIsMuted(false);
      engineRef.current?.setMuted(false);
    }
  };

  const progressPct =
    totalPhaseSeconds > 0
      ? Math.min(100, Math.max(0, ((totalPhaseSeconds - secondsLeft) / totalPhaseSeconds) * 100))
      : 0;

  return (
    <div className="glass-panel rounded-3xl p-5">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-widest text-[#005E7C] dark:text-[#98CFE2]">
            Pomodoro
          </h2>
          {sessionsCompleted > 0 && (
            <span className="rounded-full bg-[#0094C6]/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#005E7C] dark:text-[#0094C6]">
              {sessionsCompleted} done
            </span>
          )}
        </div>

        <div className="glass-pill inline-flex shrink-0 rounded-xl p-0.5">
          <button
            type="button"
            onClick={() => handleSwitchPhase('work')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              phase === 'work'
                ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
            }`}
          >
            Focus
          </button>
          <button
            type="button"
            onClick={() => handleSwitchPhase('break')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
              phase === 'break'
                ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
            }`}
          >
            Break
          </button>
        </div>
      </div>

      {/* Attached Task Banner (when focusing a specific task) */}
      {focusedTask && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-[#0094C6]/30 bg-[#0094C6]/10 px-3 py-2">
          <span className="truncate text-xs font-semibold text-[#040F16] dark:text-[#E8F6FC]">
            {focusedTask.title}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            {onCompleteTask && (
              <button
                type="button"
                onClick={() => {
                  onCompleteTask(focusedTask.id);
                  onClearFocusedTask?.();
                  setIsRunning(false);
                }}
                title="Mark task done"
                aria-label="Mark focused task complete"
                className="rounded-lg p-1 text-emerald-600 transition hover:bg-emerald-500/15 dark:text-emerald-400"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
            )}
            {onClearFocusedTask && (
              <button
                type="button"
                onClick={onClearFocusedTask}
                title="Detach task"
                aria-label="Detach focused task"
                className="rounded-lg p-1 text-[#005E7C] transition hover:bg-[#0094C6]/15 dark:text-[#98CFE2]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero Clock + Thin Progress Bar */}
      <div className="mt-4 flex items-baseline justify-between">
        <div className="font-mono text-4xl font-bold tracking-tight tabular-nums text-[#040F16] sm:text-[42px] dark:text-[#E8F6FC]">
          {formatClock(secondsLeft)}
        </div>

        {/* Slim Segmented Presets */}
        <div className="glass-pill inline-flex rounded-xl p-0.5">
          {(
            [
              { id: '25', label: '25m' },
              { id: '50', label: '50m' },
              { id: 'custom', label: 'Custom' },
            ] as const
          ).map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectPreset(item.id)}
                className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition ${
                  active
                    ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                    : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-[#005E7C]/15 dark:bg-[#0094C6]/15">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#005E7C] to-[#0094C6] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Inline Custom Work / Break Durations */}
      {preset === 'custom' && (
        <div className="mt-3 flex items-center gap-2">
          <label className="glass-card flex flex-1 items-center justify-between rounded-xl px-2.5 py-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#005E7C] dark:text-[#98CFE2]">
              Work
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={180}
                value={customWorkMins}
                onChange={(e) => handleCustomWorkChange(e.target.value)}
                aria-label="Custom work minutes"
                className="w-11 bg-transparent text-right font-mono text-xs font-bold text-[#040F16] focus:outline-none dark:text-[#E8F6FC]"
              />
              <span className="font-mono text-[10px] text-[#005E7C] dark:text-[#98CFE2]">m</span>
            </div>
          </label>
          <label className="glass-card flex flex-1 items-center justify-between rounded-xl px-2.5 py-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#005E7C] dark:text-[#98CFE2]">
              Break
            </span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min={1}
                max={60}
                value={customBreakMins}
                onChange={(e) => handleCustomBreakChange(e.target.value)}
                aria-label="Custom break minutes"
                className="w-11 bg-transparent text-right font-mono text-xs font-bold text-[#040F16] focus:outline-none dark:text-[#E8F6FC]"
              />
              <span className="font-mono text-[10px] text-[#005E7C] dark:text-[#98CFE2]">m</span>
            </div>
          </label>
        </div>
      )}

      {/* Transport Controls */}
      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setIsRunning((r) => !r)}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#005E7C] px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-[#005E7C]/20 transition hover:bg-[#001242] dark:bg-[#0094C6] dark:text-[#040F16] dark:shadow-[#0094C6]/20 dark:hover:bg-[#26B2E0]"
        >
          {isRunning ? (
            <>
              <Pause className="h-4 w-4" />
              Pause
            </>
          ) : (
            <>
              <Play className="h-4 w-4" />
              Start {phase === 'work' ? `${activeDurations.work}m` : `${activeDurations.break}m`}
            </>
          )}
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset Pomodoro timer"
          title="Reset"
          className="glass-pill flex h-10 w-10 items-center justify-center rounded-2xl text-[#005E7C] transition hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-[#E8F6FC]"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => handleSwitchPhase(phase === 'work' ? 'break' : 'work')}
          aria-label={phase === 'work' ? 'Skip to break' : 'Skip to focus'}
          title={phase === 'work' ? 'Skip to break' : 'Skip to focus'}
          className="glass-pill flex h-10 w-10 items-center justify-center rounded-2xl text-[#005E7C] transition hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-[#E8F6FC]"
        >
          <SkipForward className="h-4 w-4" />
        </button>
      </div>

      {/* Compact Ambient Soundscape Footer */}
      <div className="mt-4 border-t border-[#005E7C]/15 pt-3.5 dark:border-[#0094C6]/20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleToggleNoise()}
              aria-label={isNoisePlaying ? 'Pause ambient noise' : 'Play ambient noise'}
              title={isNoisePlaying ? 'Pause sound' : 'Play sound'}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                isNoisePlaying
                  ? 'bg-[#005E7C] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                  : 'glass-pill text-[#040F16] hover:bg-[#0094C6]/10 dark:text-[#E8F6FC]'
              }`}
            >
              {isNoisePlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
            </button>

            <div className="glass-pill inline-flex rounded-xl p-0.5">
              {(
                [
                  { id: 'white', label: 'White' },
                  { id: 'brown', label: 'Brown' },
                ] as const
              ).map((opt) => {
                const active = noiseType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectNoiseType(opt.id)}
                    className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                      active
                        ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                        : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={isMuted ? 'Unmute ambient noise' : 'Mute ambient noise'}
              title={isMuted ? 'Unmute' : 'Mute'}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                isMuted
                  ? 'text-red-500'
                  : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-[#E8F6FC]'
              }`}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>

            <input
              type="range"
              min={0}
              max={100}
              value={isMuted ? 0 : volume}
              onChange={(e) => handleVolumeChange(Number(e.target.value))}
              aria-label="Ambient noise volume"
              className="h-1.5 w-20 cursor-pointer appearance-none rounded-full bg-[#005E7C]/20 accent-[#005E7C] sm:w-24 dark:bg-[#0094C6]/25 dark:accent-[#0094C6]"
            />

            <span className="w-7 text-right font-mono text-[10px] font-medium tabular-nums text-[#005E7C] dark:text-[#98CFE2]">
              {isMuted ? '0%' : `${volume}%`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
