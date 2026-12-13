import React, { Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  AlertCircle,
  Cloud,
  FileSpreadsheet,
  Flame,
  History,
  ListTodo,
  LogIn,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useAuth } from './hooks/useAuth';
import { useDailyState } from './hooks/useDailyState';
import { useTheme } from './hooks/useTheme';
import { formatDisplayDate } from './lib/dates';
import { ActiveTab } from './types';
import { AmbientCanvas } from './components/AmbientCanvas';
import { TodayView } from './components/TodayView';
import { StreaksView } from './components/StreaksView';
import { HistoryView } from './components/HistoryView';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { GeminiChatBox } from './components/GeminiChatBox';

const SheetsView = React.lazy(() =>
  import('./components/SheetsView').then((m) => ({ default: m.SheetsView }))
);

function getDayProgressInfo(now: Date): { timeLabel: string; dayPct: number } {
  const timeLabel = now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
  const mins = now.getHours() * 60 + now.getMinutes();
  const dayPct = Math.round((mins / 1440) * 100);
  return { timeLabel, dayPct };
}

export const App: React.FC = () => {
  const auth = useAuth();
  const daily = useDailyState(auth.user, auth.loading);
  const resolvedTheme = useTheme(daily.settings.theme);

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [clock, setClock] = useState(() => getDayProgressInfo(new Date()));

  useEffect(() => {
    const id = window.setInterval(() => {
      setClock(getDayProgressInfo(new Date()));
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const formattedToday = formatDisplayDate(daily.currentDate, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const tabs: { id: ActiveTab; label: string; icon: React.ElementType }[] = [
    { id: 'today', label: 'Today', icon: ListTodo },
    { id: 'sheets', label: 'Sheets', icon: FileSpreadsheet },
    { id: 'streaks', label: 'Streaks', icon: Flame },
    { id: 'history', label: 'History', icon: History },
  ];

  const toggleQuickTheme = () => {
    daily.updateSettings({
      theme: resolvedTheme === 'dark' ? 'light' : 'dark',
    });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen overflow-x-hidden bg-canvas-light text-[#040F16] transition-colors duration-300 dark:bg-canvas-dark dark:text-[#E8F6FC]">
        <AmbientCanvas />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-8 sm:pt-8 md:pb-12">
          {/* Architectural Smoked-Glass Top Bar */}
          <header className="glass-panel mb-6 flex items-center justify-between gap-4 rounded-3xl p-3.5 sm:mb-8 sm:px-6 sm:py-4">
            <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
              {/* Custom Geometric Dracker Horizon Mark */}
              <div className="glass-card flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl sm:h-12 sm:w-12">
                <svg
                  viewBox="0 0 28 28"
                  className="h-6 w-6 sm:h-7 sm:w-7"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="14"
                    cy="14"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    className="text-[#005E7C] dark:text-[#0094C6]"
                  />
                  <path
                    d="M4 16.5H24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    className="text-[#005E7C] dark:text-[#0094C6]"
                  />
                  <path d="M8.5 16.5a5.5 5.5 0 0 1 11 0" className="fill-[#0094C6] dark:fill-[#0094C6]" />
                  <circle cx="14" cy="7.5" r="1.4" className="fill-[#001242] dark:fill-[#E8F6FC]" />
                </svg>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-bold leading-none tracking-tight text-[#040F16] sm:text-2xl dark:text-[#E8F6FC]">
                    Dracker
                  </h1>
                  <span className="glass-pill hidden shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[11px] font-medium leading-none text-[#005E7C] sm:inline-flex dark:text-[#98CFE2]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0094C6]" />
                    {clock.timeLabel}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs font-medium text-[#005E7C] sm:text-[13px] dark:text-[#98CFE2]">
                  {formattedToday} · {clock.dayPct}% of day
                </p>
              </div>
            </div>

            {/* Desktop / Tablet Segmented Navigation */}
            <nav
              aria-label="Primary sections"
              className="glass-pill hidden shrink-0 grid-cols-4 gap-1 rounded-2xl p-1 md:grid lg:min-w-[376px] xl:min-w-[408px]"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors lg:px-3.5 ${
                      active
                        ? 'text-white dark:text-[#040F16]'
                        : 'text-[#005E7C] hover:text-[#040F16] dark:text-[#98CFE2] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-nav-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute inset-0 rounded-xl bg-[#001242] shadow-sm dark:bg-[#0094C6]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 ${
                        active ? 'text-[#0094C6] dark:text-[#040F16]' : ''
                      }`}
                    />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </nav>

            {/* Right Actions (Responsive across Phone & Desktop) */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('streaks')}
                title="View streaks"
                className={`inline-flex items-center gap-1.5 rounded-2xl px-2.5 py-2 text-xs font-semibold transition hover:scale-[1.02] sm:px-3.5 sm:py-2.5 sm:text-sm ${
                  daily.streaks.isTodayCompleted
                    ? 'border border-[#0094C6]/45 bg-[#0094C6]/15 text-[#005E7C] dark:text-[#0094C6]'
                    : 'glass-pill text-[#040F16] dark:text-[#E8F6FC]'
                }`}
              >
                <Flame
                  className={`h-4 w-4 ${
                    daily.streaks.currentStreak > 0
                      ? 'text-[#0094C6]'
                      : 'text-[#5A7A8C]'
                  }`}
                />
                <span className="font-mono font-bold tabular-nums">
                  {daily.streaks.currentStreak}
                </span>
                <span className="hidden text-xs font-medium opacity-75 sm:inline">
                  {daily.streaks.currentStreak === 1 ? 'day' : 'days'}
                </span>
              </button>

              <button
                type="button"
                onClick={toggleQuickTheme}
                aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
                title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
                className="glass-pill flex h-9 w-9 items-center justify-center rounded-2xl text-[#005E7C] transition hover:scale-105 hover:text-[#040F16] sm:h-10 sm:w-10 dark:text-[#98CFE2] dark:hover:text-[#E8F6FC]"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                aria-label={auth.user ? 'Manage cloud account' : 'Sign in'}
                title={
                  auth.user
                    ? `Signed in as ${auth.user.displayName || auth.user.email || 'user'} (${daily.syncStatus})`
                    : 'Sign in to sync with Firestore'
                }
                className="glass-pill inline-flex h-9 items-center gap-1.5 rounded-2xl px-2.5 text-xs font-semibold text-[#040F16] transition hover:scale-[1.02] sm:h-10 sm:px-3 dark:text-[#E8F6FC]"
              >
                {auth.user ? (
                  <>
                    {auth.user.photoURL ? (
                      <span className="relative inline-flex shrink-0">
                        <img
                          src={auth.user.photoURL}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-5 w-5 rounded-full object-cover"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-white dark:ring-[#001242] ${
                            daily.syncStatus === 'error'
                              ? 'bg-red-500'
                              : daily.syncStatus === 'syncing' || daily.syncStatus === 'loading'
                              ? 'animate-pulse bg-[#0094C6]'
                              : 'bg-emerald-500'
                          }`}
                        />
                      </span>
                    ) : (
                      <Cloud
                        className={`h-4 w-4 ${
                          daily.syncStatus === 'error'
                            ? 'text-red-500'
                            : daily.syncStatus === 'syncing' || daily.syncStatus === 'loading'
                            ? 'text-[#0094C6]'
                            : 'text-emerald-500'
                        }`}
                      />
                    )}
                    <span className="hidden max-w-[84px] truncate xl:inline">
                      {auth.user.displayName?.split(' ')[0] ||
                        auth.user.email?.split('@')[0] ||
                        'Account'}
                    </span>
                  </>
                ) : (
                  <>
                    <LogIn className="h-4 w-4" />
                    <span className="hidden sm:inline">Sign In</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label="Open settings"
                title="Settings"
                className="glass-pill flex h-9 w-9 items-center justify-center rounded-2xl text-[#005E7C] transition hover:scale-105 hover:text-[#040F16] sm:h-10 sm:w-10 dark:text-[#98CFE2] dark:hover:text-[#E8F6FC]"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Main Content */}
          <main>
            {auth.user && daily.syncStatus === 'error' && daily.syncError && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs font-medium text-red-600 sm:text-sm dark:text-red-300">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>
                    Cloud sync failed: {daily.syncError}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAuthOpen(true)}
                  className="rounded-xl bg-red-500/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-red-500/25"
                >
                  Check Account
                </button>
              </div>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10, scale: 0.992 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8, scale: 0.992 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {activeTab === 'today' && <TodayView daily={daily} />}
                {activeTab === 'sheets' && (
                  <Suspense
                    fallback={
                      <div className="glass-panel rounded-3xl p-12 text-center text-sm text-neutral-500 dark:text-neutral-400">
                        Loading Sheet Library...
                      </div>
                    }
                  >
                    <SheetsView
                      daily={daily}
                      onNavigateToToday={() => setActiveTab('today')}
                    />
                  </Suspense>
                )}
                {activeTab === 'streaks' && <StreaksView daily={daily} />}
                {activeTab === 'history' && <HistoryView daily={daily} />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        {/* Mobile Bottom Frosted Navigation Dock */}
        <nav
          aria-label="Mobile navigation"
          className="glass-panel fixed inset-x-3 bottom-3 z-30 grid grid-cols-4 gap-1 rounded-2xl p-1.5 md:hidden"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={`mobile-${tab.id}`}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors ${
                  active
                    ? 'text-white dark:text-[#040F16]'
                    : 'text-[#005E7C] dark:text-[#98CFE2]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-[#001242] shadow-sm dark:bg-[#0094C6]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 ${
                    active ? 'text-[#0094C6] dark:text-[#040F16]' : ''
                  }`}
                />
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        <SettingsModal
          isOpen={isSettingsOpen}
          settings={daily.settings}
          userEmail={auth.user?.email}
          userName={auth.user?.displayName}
          onOpenAccount={() => setIsAuthOpen(true)}
          onUpdateSettings={daily.updateSettings}
          onResetAllData={daily.resetAllData}
          onClose={() => setIsSettingsOpen(false)}
        />

        <AuthModal
          isOpen={isAuthOpen}
          auth={auth}
          syncStatus={daily.syncStatus}
          syncError={daily.syncError}
          streaks={daily.streaks}
          onImportGuestWorkspace={daily.importGuestWorkspace}
          onClose={() => setIsAuthOpen(false)}
        />

        <GeminiChatBox
          daily={daily}
          isOpen={isChatOpen}
          onToggleOpen={setIsChatOpen}
        />
      </div>
    </MotionConfig>
  );
};

export default App;
