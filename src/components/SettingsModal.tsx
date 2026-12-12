import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Cloud, HardDrive, Monitor, Moon, Sun, Trash2, X } from 'lucide-react';
import { ThemePreference, UserSettings } from '../types';

interface SettingsModalProps {
  isOpen: boolean;
  settings: UserSettings;
  userEmail?: string | null;
  userName?: string | null;
  onOpenAccount: () => void;
  onUpdateSettings: (updates: Partial<UserSettings>) => void;
  onResetAllData: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  settings,
  userEmail,
  userName,
  onOpenAccount,
  onUpdateSettings,
  onResetAllData,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setConfirmReset(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const themes: { value: ThemePreference; label: string; icon: React.ElementType }[] = [
    { value: 'system', label: 'System', icon: Monitor },
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-panel max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-3xl p-5 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
        <div className="flex items-center justify-between">
          <div>
            <h2
              id="settings-title"
              className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white"
            >
              Settings
            </h2>
            <p className="mt-0.5 text-sm text-neutral-500 dark:text-neutral-400">
              Customize appearance and streak preferences.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="glass-pill rounded-2xl p-2.5 text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-7 space-y-6">
          {/* Theme */}
          <div>
            <label className="block text-sm font-semibold text-neutral-700 dark:text-neutral-200">
              Appearance
            </label>
            <div className="mt-2.5 grid grid-cols-3 gap-2.5">
              {themes.map(({ value, label, icon: Icon }) => {
                const active = settings.theme === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: value })}
                    className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition ${
                      active
                        ? 'bg-[#001242] text-white shadow-sm dark:bg-[#0094C6] dark:text-[#040F16]'
                        : 'glass-pill text-[#005E7C] hover:bg-[#0094C6]/10 dark:text-[#98CFE2] dark:hover:bg-[#0094C6]/15'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Minimum tasks for streak */}
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-base font-semibold text-neutral-900 dark:text-white">
                  Minimum tasks per day
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  Minimum planned &amp; completed tasks required to qualify for a streak.
                </p>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      minTasksForStreak: Math.max(1, settings.minTasksForStreak - 1),
                    })
                  }
                  disabled={settings.minTasksForStreak <= 1}
                  aria-label="Decrease minimum tasks"
                  className="glass-pill flex h-10 w-10 items-center justify-center rounded-2xl text-base font-bold text-neutral-700 transition hover:bg-black/5 disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  −
                </button>
                <span className="w-7 text-center text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                  {settings.minTasksForStreak}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      minTasksForStreak: Math.min(20, settings.minTasksForStreak + 1),
                    })
                  }
                  disabled={settings.minTasksForStreak >= 20}
                  aria-label="Increase minimum tasks"
                  className="glass-pill flex h-10 w-10 items-center justify-center rounded-2xl text-base font-bold text-neutral-700 transition hover:bg-black/5 disabled:opacity-35 dark:text-neutral-200 dark:hover:bg-white/10"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {/* Account & Cloud Sync */}
          <div className="glass-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {userEmail || userName ? (
                    <Cloud className="h-4 w-4 shrink-0 text-emerald-500" />
                  ) : (
                    <HardDrive className="h-4 w-4 shrink-0 text-neutral-400" />
                  )}
                  <p className="truncate text-base font-semibold text-neutral-900 dark:text-white">
                    {userEmail || userName ? 'Firestore Cloud Sync' : 'Guest Mode (Local)'}
                  </p>
                </div>
                <p className="mt-0.5 truncate text-xs text-neutral-500 dark:text-neutral-400">
                  {userEmail || userName
                    ? `Signed in as ${userName || userEmail}`
                    : 'Sign in to sync tasks and streaks across devices.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAccount();
                }}
                className="glass-pill shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold text-neutral-800 transition hover:bg-black/5 dark:text-neutral-100 dark:hover:bg-white/10"
              >
                {userEmail || userName ? 'Manage' : 'Sign In'}
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="border-t border-black/5 pt-5 dark:border-white/10">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-semibold text-red-500 transition hover:bg-red-500/10"
              >
                <Trash2 className="h-4 w-4" />
                Reset all data
              </button>
            ) : (
              <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4">
                <p className="text-sm font-medium text-red-600 dark:text-red-300">
                  This will permanently clear all today&apos;s tasks, history, and streaks.
                </p>
                <div className="mt-3 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="rounded-xl bg-red-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-600"
                  >
                    Confirm Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="glass-pill rounded-xl px-4 py-2 text-sm font-semibold text-neutral-700 dark:text-neutral-200"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
