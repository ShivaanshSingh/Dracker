import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Cloud,
  CloudOff,
  Download,
  Flame,
  Loader2,
  LogOut,
  Mail,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AuthState } from '../hooks/useAuth';
import { CloudSyncStatus } from '../hooks/useDailyState';
import { loadState } from '../lib/storage';
import { StreakInfo } from '../types';

interface AuthModalProps {
  isOpen: boolean;
  auth: AuthState;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  streaks: StreakInfo;
  onImportGuestWorkspace?: () => void;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  auth,
  syncStatus,
  syncError,
  streaks,
  onImportGuestWorkspace,
  onClose,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [guestImported, setGuestImported] = useState(false);

  const guestSummary = React.useMemo(() => {
    if (!isOpen || !auth.user) return null;
    const local = loadState();
    const taskCount = local.todayTasks.length;
    const sheetCount = local.sheets.length;
    const historyCount = Object.keys(local.history).length;
    if (taskCount === 0 && sheetCount === 0 && historyCount === 0) return null;
    return { taskCount, sheetCount, historyCount };
  }, [isOpen, auth.user]);

  useEffect(() => {
    if (!isOpen) {
      setGuestImported(false);
      auth.clearError();
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, auth.clearError]);

  const handleModeChange = (nextMode: 'signin' | 'signup') => {
    setMode(nextMode);
    auth.clearError();
  };

  const handleGoogle = async () => {
    const ok = await auth.signInGoogle();
    if (ok) onClose();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    const ok =
      mode === 'signin'
        ? await auth.signInEmail(email, password)
        : await auth.signUpEmail(email, password, name);
    if (ok) {
      setPassword('');
      onClose();
    }
  };

  const user = auth.user;
  const displayLabel = user?.displayName || user?.email || 'Dayora User';
  const initial = displayLabel.charAt(0).toUpperCase();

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
          aria-labelledby="auth-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            className="glass-panel max-h-[88vh] w-full max-w-md overflow-y-auto rounded-3xl p-5 sm:p-7"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="auth-modal-title"
                  className="text-xl font-bold tracking-tight text-neutral-900 dark:text-white"
                >
                  {user ? 'Cloud Account' : 'Sign in to Dayora'}
                </h2>
                <p className="mt-0.5 text-xs text-neutral-500 sm:text-sm dark:text-neutral-400">
                  {user
                    ? 'Tasks, history, sheets, and streaks sync via Firestore.'
                    : 'Sync streaks, tasks, and sheets across devices.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close account modal"
                className="glass-pill rounded-2xl p-2.5 text-neutral-500 transition hover:text-neutral-900 dark:text-neutral-300 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {!auth.isConfigured ? (
              <div className="mt-6 rounded-2xl border border-[#0094C6]/35 bg-[#0094C6]/10 p-4 text-sm text-[#005E7C] dark:text-[#98CFE2]">
                <div className="flex items-start gap-2.5">
                  <CloudOff className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Firebase is not configured yet</p>
                    <p className="mt-1 text-xs leading-relaxed opacity-90">
                      Add your Firebase Web App keys (
                      <code className="font-mono">VITE_FIREBASE_API_KEY</code>,{' '}
                      <code className="font-mono">VITE_FIREBASE_AUTH_DOMAIN</code>,{' '}
                      <code className="font-mono">VITE_FIREBASE_PROJECT_ID</code>,{' '}
                      <code className="font-mono">VITE_FIREBASE_APP_ID</code>) to{' '}
                      <code className="font-mono">.env</code> and Vercel Environment Variables.
                    </p>
                  </div>
                </div>
              </div>
            ) : user ? (
              <div className="mt-6 space-y-5">
                <div className="glass-card flex items-center gap-3.5 rounded-2xl p-4">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayLabel}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 rounded-2xl object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-lg font-bold text-accent">
                      {initial}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base font-semibold text-neutral-900 dark:text-white">
                      {user.displayName || 'Signed in user'}
                    </p>
                    {user.email && (
                      <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                        {user.email}
                      </p>
                    )}
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium">
                      {syncStatus === 'syncing' || syncStatus === 'loading' ? (
                        <span className="inline-flex items-center gap-1 text-[#005E7C] dark:text-[#0094C6]">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          {syncStatus === 'loading' ? 'Loading cloud data...' : 'Syncing...'}
                        </span>
                      ) : syncStatus === 'error' ? (
                        <span className="inline-flex items-center gap-1 text-red-500">
                          <AlertCircle className="h-3.5 w-3.5" />
                          Sync error
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <Cloud className="h-3.5 w-3.5" />
                          Synced to Firestore
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {syncError && (
                  <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                    {syncError}
                  </div>
                )}

                <div className="glass-card grid grid-cols-3 gap-2 rounded-2xl p-3.5 text-center">
                  <div>
                    <div className="flex items-center justify-center gap-1 text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                      <Flame className="h-4 w-4 text-accent" />
                      {streaks.currentStreak}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Current</p>
                  </div>
                  <div>
                    <div className="text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                      {streaks.longestStreak}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Best</p>
                  </div>
                  <div>
                    <div className="text-lg font-bold tabular-nums text-neutral-900 dark:text-white">
                      {streaks.totalCompletedDays}
                    </div>
                    <p className="text-[11px] text-neutral-500 dark:text-neutral-400">Days Done</p>
                  </div>
                </div>

                {guestSummary && onImportGuestWorkspace && !guestImported && (
                  <div className="rounded-2xl border border-[#0094C6]/30 bg-[#0094C6]/10 p-3.5">
                    <p className="text-xs font-medium text-[#040F16] dark:text-[#E8F6FC]">
                      Local guest data found on this device ({guestSummary.taskCount} tasks,{' '}
                      {guestSummary.sheetCount} sheets, {guestSummary.historyCount} history days).
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onImportGuestWorkspace();
                        setGuestImported(true);
                      }}
                      className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl bg-[#005E7C] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#001242] dark:bg-[#0094C6] dark:text-[#040F16] dark:hover:bg-[#26B2E0]"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Import to Cloud Account
                    </button>
                  </div>
                )}

                {guestImported && (
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Local guest tasks, sheets, and history merged into your cloud account.
                  </div>
                )}

                <p className="text-xs leading-relaxed text-neutral-500 dark:text-neutral-400">
                  Signing out switches back to your local guest workspace without deleting your cloud data.
                </p>

                <button
                  type="button"
                  onClick={() => {
                    void auth.signOut().then(() => onClose());
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-600 transition hover:bg-red-500/15 dark:text-red-300"
                >
                  <LogOut className="h-4 w-4" />
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="mt-6 space-y-5">
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={auth.isSubmitting}
                  className="glass-card flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-3 text-sm font-semibold text-neutral-900 transition hover:bg-black/5 disabled:opacity-50 dark:text-white dark:hover:bg-white/10"
                >
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>

                <div className="flex items-center gap-3 text-xs text-neutral-400">
                  <span className="h-px flex-1 bg-black/10 dark:bg-white/10" />
                  <span>or continue with email</span>
                  <span className="h-px flex-1 bg-black/10 dark:bg-white/10" />
                </div>

                <div className="glass-pill grid grid-cols-2 gap-1 rounded-2xl p-1">
                  <button
                    type="button"
                    onClick={() => handleModeChange('signin')}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      mode === 'signin'
                        ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                        : 'text-[#005E7C] dark:text-[#98CFE2]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModeChange('signup')}
                    className={`rounded-xl py-2 text-xs font-semibold transition ${
                      mode === 'signup'
                        ? 'bg-[#001242] text-white dark:bg-[#0094C6] dark:text-[#040F16]'
                        : 'text-[#005E7C] dark:text-[#98CFE2]'
                    }`}
                  >
                    Create Account
                  </button>
                </div>

                <form onSubmit={handleEmailSubmit} className="space-y-3">
                  {mode === 'signup' && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                        Name (optional)
                      </label>
                      <div className="relative">
                        <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your name"
                          className="glass-card w-full rounded-2xl py-2.5 pl-10 pr-3.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-accent/40 dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="glass-card w-full rounded-2xl py-2.5 pl-10 pr-3.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-accent/40 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-300">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                      className="glass-card w-full rounded-2xl px-3.5 py-2.5 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:ring-2 focus:ring-accent/40 dark:text-white"
                    />
                  </div>

                  {auth.authError && (
                    <div className="flex items-start gap-2 rounded-2xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-600 dark:text-red-300">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{auth.authError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={auth.isSubmitting}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-4 py-3 text-sm font-semibold text-onAccent transition hover:bg-accent-hover disabled:opacity-50"
                  >
                    {auth.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {mode === 'signin' ? 'Sign In' : 'Create Account'}
                  </button>
                </form>

                <p className="text-center text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
                  Signing in opens your cloud workspace. Local guest tasks remain untouched on this device.
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
