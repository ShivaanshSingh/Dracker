import { useState, useCallback, useEffect, useMemo } from 'react';
import {
  Task,
  DailyStorageState,
  UserSettings,
  Priority,
  StreakInfo,
  DayRecord,
  SheetSection,
} from '../types';
import { loadState, saveState, getDefaultState } from '../lib/storage';
import { getTodayDateString } from '../lib/dates';
import { computeStreaks, buildDayRecord } from '../lib/streaks';

export interface DailyState {
  todayTasks: Task[];
  history: Record<string, DayRecord>;
  sheets: SheetSection[];
  settings: UserSettings;
  currentDate: string;
  streaks: StreakInfo;
  isLoaded: boolean;
  hasPendingRollover: boolean;
  rolloverTasks: Task[];
  addTask: (title: string, estimateMinutes?: number, priority?: Priority) => void;
  updateTask: (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;
  reorderTask: (id: string, direction: 'up' | 'down') => void;
  moveTask: (fromIndex: number, toIndex: number) => void;
  clearCompletedTasks: () => void;
  acceptRollover: () => void;
  dismissRollover: () => void;
  addSheetSections: (sections: SheetSection[]) => void;
  toggleSheetRow: (sectionId: string, rowId: string) => void;
  deleteSheetSection: (sectionId: string) => void;
  deleteSheetCollection: (collectionKey: string) => void;
  updateSettings: (updates: Partial<UserSettings>) => void;
  resetAllData: () => void;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
}

export function useDailyState(): DailyState {
  const [isLoaded, setIsLoaded] = useState(false);
  const [state, setState] = useState<DailyStorageState>(getDefaultState);
  const [hasPendingRollover, setHasPendingRollover] = useState(false);
  const [rolloverTasks, setRolloverTasks] = useState<Task[]>([]);

  // Load from localStorage on mount
  useEffect(() => {
    const loaded = loadState();
    const today = getTodayDateString();
    if (loaded.currentDate !== today && loaded.todayTasks.length > 0) {
      const prevDate = loaded.currentDate;
      const prevRecord = buildDayRecord(prevDate, loaded.todayTasks, loaded.settings.minTasksForStreak);
      const newHistory = { ...loaded.history, [prevDate]: prevRecord };
      const unfinished = loaded.todayTasks.filter((t) => !t.completed);
      if (unfinished.length > 0) {
        setRolloverTasks(unfinished.map((t) => ({ ...t, completed: false, completedAt: undefined })));
        setHasPendingRollover(true);
      }
      setState({ ...loaded, currentDate: today, todayTasks: [], history: newHistory, lastActiveDate: today });
    } else {
      setState({ ...loaded, currentDate: today, lastActiveDate: today });
    }
    setIsLoaded(true);
  }, []);

  // Persist to localStorage whenever state changes
  useEffect(() => {
    if (isLoaded) {
      saveState(state);
    }
  }, [state, isLoaded]);

  // Handle midnight rollover if app stays open across days
  useEffect(() => {
    if (!isLoaded) return;

    const checkDayChange = () => {
      const today = getTodayDateString();
      setState((prev) => {
        if (prev.currentDate === today) return prev;
        let nextHistory = prev.history;
        if (prev.todayTasks.length > 0) {
          const prevRecord = buildDayRecord(
            prev.currentDate,
            prev.todayTasks,
            prev.settings.minTasksForStreak
          );
          nextHistory = { ...prev.history, [prev.currentDate]: prevRecord };
          const unfinished = prev.todayTasks.filter((t) => !t.completed);
          if (unfinished.length > 0) {
            setRolloverTasks(
              unfinished.map((t) => ({ ...t, completed: false, completedAt: undefined }))
            );
            setHasPendingRollover(true);
          }
        }
        return {
          ...prev,
          currentDate: today,
          todayTasks: [],
          history: nextHistory,
          lastActiveDate: today,
        };
      });
    };

    const interval = window.setInterval(checkDayChange, 60_000);
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkDayChange();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [isLoaded]);

  const addTask = useCallback(
    (title: string, estimateMinutes?: number, priority: Priority = 'normal') => {
      const trimmed = title.trim();
      if (!trimmed) return;
      const validMinutes =
        typeof estimateMinutes === 'number' && Number.isFinite(estimateMinutes) && estimateMinutes > 0
          ? Math.round(estimateMinutes)
          : undefined;

      const newTask: Task = {
        id: generateId(),
        title: trimmed,
        completed: false,
        estimateMinutes: validMinutes,
        priority,
        createdAt: Date.now(),
      };

      setState((prev) => ({
        ...prev,
        todayTasks: [...prev.todayTasks, newTask],
        lastActiveDate: getTodayDateString(),
      }));
    },
    []
  );

  const updateTask = useCallback(
    (id: string, updates: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
      setState((prev) => ({
        ...prev,
        todayTasks: prev.todayTasks.map((task) => {
          if (task.id !== id) return task;
          const nextTitle =
            updates.title !== undefined ? updates.title.trim() || task.title : task.title;
          const nextEstimate =
            updates.estimateMinutes !== undefined
              ? updates.estimateMinutes && updates.estimateMinutes > 0
                ? Math.round(updates.estimateMinutes)
                : undefined
              : task.estimateMinutes;
          return {
            ...task,
            ...updates,
            title: nextTitle,
            estimateMinutes: nextEstimate,
          };
        }),
      }));
    },
    []
  );

  const deleteTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      todayTasks: prev.todayTasks.filter((task) => task.id !== id),
    }));
  }, []);

  const toggleTask = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      todayTasks: prev.todayTasks.map((task) => {
        if (task.id !== id) return task;
        const nextCompleted = !task.completed;
        return {
          ...task,
          completed: nextCompleted,
          completedAt: nextCompleted ? Date.now() : undefined,
        };
      }),
    }));
  }, []);

  const reorderTask = useCallback((id: string, direction: 'up' | 'down') => {
    setState((prev) => {
      const index = prev.todayTasks.findIndex((t) => t.id === id);
      if (index === -1) return prev;
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= prev.todayTasks.length) return prev;
      const nextTasks = [...prev.todayTasks];
      const [moved] = nextTasks.splice(index, 1);
      nextTasks.splice(targetIndex, 0, moved);
      return { ...prev, todayTasks: nextTasks };
    });
  }, []);

  const moveTask = useCallback((fromIndex: number, toIndex: number) => {
    setState((prev) => {
      if (
        fromIndex < 0 ||
        fromIndex >= prev.todayTasks.length ||
        toIndex < 0 ||
        toIndex >= prev.todayTasks.length ||
        fromIndex === toIndex
      ) {
        return prev;
      }
      const nextTasks = [...prev.todayTasks];
      const [moved] = nextTasks.splice(fromIndex, 1);
      nextTasks.splice(toIndex, 0, moved);
      return { ...prev, todayTasks: nextTasks };
    });
  }, []);

  const clearCompletedTasks = useCallback(() => {
    setState((prev) => ({
      ...prev,
      todayTasks: prev.todayTasks.filter((task) => !task.completed),
    }));
  }, []);

  const acceptRollover = useCallback(() => {
    if (rolloverTasks.length === 0) {
      setHasPendingRollover(false);
      return;
    }
    const now = Date.now();
    const cloned = rolloverTasks.map((task, idx) => ({
      ...task,
      id: `${now}-${idx}-${Math.random().toString(36).substring(2, 7)}`,
      completed: false,
      completedAt: undefined,
      createdAt: now + idx,
    }));
    setState((prev) => ({
      ...prev,
      todayTasks: [...prev.todayTasks, ...cloned],
      lastActiveDate: getTodayDateString(),
    }));
    setRolloverTasks([]);
    setHasPendingRollover(false);
  }, [rolloverTasks]);

  const dismissRollover = useCallback(() => {
    setRolloverTasks([]);
    setHasPendingRollover(false);
  }, []);

  const addSheetSections = useCallback((sections: SheetSection[]) => {
    if (sections.length === 0) return;
    setState((prev) => ({
      ...prev,
      sheets: [...sections, ...prev.sheets],
    }));
  }, []);

  const toggleSheetRow = useCallback((sectionId: string, rowId: string) => {
    setState((prev) => ({
      ...prev,
      sheets: prev.sheets.map((section) => {
        if (section.id !== sectionId) return section;
        return {
          ...section,
          rows: section.rows.map((row) => {
            if (row.id !== rowId) return row;
            const nextCompleted = !row.completed;
            return {
              ...row,
              completed: nextCompleted,
              completedAt: nextCompleted ? Date.now() : undefined,
            };
          }),
        };
      }),
    }));
  }, []);

  const deleteSheetSection = useCallback((sectionId: string) => {
    setState((prev) => ({
      ...prev,
      sheets: prev.sheets.filter((s) => s.id !== sectionId),
    }));
  }, []);

  const deleteSheetCollection = useCallback((collectionKey: string) => {
    setState((prev) => ({
      ...prev,
      sheets: prev.sheets.filter(
        (s) => (s.collectionId ?? s.sourceFileName) !== collectionKey
      ),
    }));
  }, []);

  const updateSettings = useCallback((updates: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...updates,
        minTasksForStreak:
          updates.minTasksForStreak !== undefined
            ? Math.max(1, Math.round(updates.minTasksForStreak))
            : prev.settings.minTasksForStreak,
      },
    }));
  }, []);

  const resetAllData = useCallback(() => {
    const fresh = getDefaultState();
    saveState(fresh);
    setState(fresh);
    setRolloverTasks([]);
    setHasPendingRollover(false);
  }, []);

  const streaks = useMemo(
    () =>
      computeStreaks(
        state.history,
        state.todayTasks,
        state.settings.minTasksForStreak
      ),
    [state.history, state.todayTasks, state.settings.minTasksForStreak]
  );

  return {
    todayTasks: state.todayTasks,
    history: state.history,
    sheets: state.sheets,
    settings: state.settings,
    currentDate: state.currentDate,
    streaks,
    isLoaded,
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
    addSheetSections,
    toggleSheetRow,
    deleteSheetSection,
    deleteSheetCollection,
    updateSettings,
    resetAllData,
  };
}
