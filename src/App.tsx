import React, { Suspense, useEffect, useState } from 'react';
import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import {
  FileSpreadsheet,
  Flame,
  History,
  ListTodo,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useDailyState } from './hooks/useDailyState';
import { useTheme } from './hooks/useTheme';
import { formatDisplayDate } from './lib/dates';
import { ActiveTab } from './types';
import { AmbientCanvas } from './components/AmbientCanvas';
import { TodayView } from './components/TodayView';
import { StreaksView } from './components/StreaksView';
import { HistoryView } from './components/HistoryView';
import { SettingsModal } from './components/SettingsModal';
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
  const daily = useDailyState();
  const resolvedTheme = useTheme(daily.settings.theme);

  const [activeTab, setActiveTab] = useState<ActiveTab>('today');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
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
      <div className="relative min-h-screen overflow-x-hidden bg-canvas-light text-[#141413] transition-colors duration-300 dark:bg-canvas-dark dark:text-[#F2F1ED]">
        <AmbientCanvas />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-28 pt-4 sm:px-8 sm:pt-8 md:pb-12">
          {/* Architectural Smoked-Glass Top Bar */}
          <header className="glass-panel mb-6 flex items-center justify-between gap-3 rounded-3xl p-3.5 sm:mb-8 sm:p-5">
            <div className="flex min-w-0 items-center gap-3 sm:gap-3.5">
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
                    className="text-neutral-400 dark:text-neutral-500"
                  />
                  <path
                    d="M4 16.5H24"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    className="text-neutral-400 dark:text-neutral-500"
                  />
                  <path d="M8.5 16.5a5.5 5.5 0 0 1 11 0" fill="#FF5C35" />
                  <circle cx="14" cy="7.5" r="1.4" fill="#FF5C35" />
                </svg>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold tracking-tight text-neutral-900 sm:text-[26px] dark:text-[#F2F1ED]">
                    Dracker
                  </h1>
                  <span className="glass-pill hidden items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium text-neutral-600 sm:inline-flex dark:text-neutral-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-accent" />
                    {clock.timeLabel}
                  </span>
                </div>
                <p className="truncate text-xs font-medium text-neutral-500 sm:text-sm dark:text-neutral-400">
                  {formattedToday} · {clock.dayPct}% of day
                </p>
              </div>
            </div>

            {/* Desktop / Tablet Segmented Navigation */}
            <nav
              aria-label="Primary sections"
              className="glass-pill hidden grid-cols-4 gap-1 rounded-2xl p-1 md:grid lg:min-w-[430px]"
            >
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center justify-center gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors lg:px-4 ${
                      active
                        ? 'text-white dark:text-neutral-950'
                        : 'text-neutral-600 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="active-nav-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        className="absolute inset-0 rounded-xl bg-neutral-900 shadow-sm dark:bg-[#F2F1ED]"
                      />
                    )}
                    <Icon
                      className={`relative z-10 h-4 w-4 ${
                        active ? 'text-accent' : ''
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
                    ? 'border border-accent/40 bg-accent/15 text-accent'
                    : 'glass-pill text-neutral-700 dark:text-neutral-200'
                }`}
              >
                <Flame
                  className={`h-4 w-4 ${
                    daily.streaks.currentStreak > 0
                      ? 'text-accent'
                      : 'text-neutral-400'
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
                className="glass-pill flex h-9 w-9 items-center justify-center rounded-2xl text-neutral-700 transition hover:scale-105 sm:h-10 sm:w-10 dark:text-neutral-200"
              >
                {resolvedTheme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsSettingsOpen(true)}
                aria-label="Open settings"
                title="Settings"
                className="glass-pill flex h-9 w-9 items-center justify-center rounded-2xl text-neutral-700 transition hover:scale-105 sm:h-10 sm:w-10 dark:text-neutral-200"
              >
                <Settings className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Main Content */}
          <main>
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
                    ? 'text-white dark:text-neutral-950'
                    : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    className="absolute inset-0 rounded-xl bg-neutral-900 shadow-sm dark:bg-[#F2F1ED]"
                  />
                )}
                <Icon
                  className={`relative z-10 h-4 w-4 ${
                    active ? 'text-accent' : ''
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
          onUpdateSettings={daily.updateSettings}
          onResetAllData={daily.resetAllData}
          onClose={() => setIsSettingsOpen(false)}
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
