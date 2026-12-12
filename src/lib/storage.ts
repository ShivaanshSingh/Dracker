import { DailyStorageState } from '../types';
import { getTodayDateString } from './dates';

const STORAGE_KEY = 'daily_app_state_v1';
export const STORAGE_VERSION = 1;

export function getDefaultState(): DailyStorageState {
  const today = getTodayDateString();
  return {
    version: STORAGE_VERSION,
    currentDate: today,
    todayTasks: [],
    history: {},
    sheets: [],
    settings: {
      minTasksForStreak: 1,
      theme: 'system',
    },
    lastActiveDate: today,
  };
}

/**
 * Normalizes a raw/partial state object (from localStorage or Firestore) into a valid DailyStorageState.
 */
export function normalizeDailyState(parsed: Partial<DailyStorageState> | null | undefined): DailyStorageState {
  const defaultState = getDefaultState();
  if (!parsed || typeof parsed !== 'object') {
    return defaultState;
  }

  return {
    version: STORAGE_VERSION,
    currentDate: typeof parsed.currentDate === 'string' ? parsed.currentDate : defaultState.currentDate,
    todayTasks: Array.isArray(parsed.todayTasks) ? parsed.todayTasks : [],
    history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
    sheets: Array.isArray(parsed.sheets) ? parsed.sheets : [],
    settings: {
      minTasksForStreak:
        typeof parsed.settings?.minTasksForStreak === 'number'
          ? Math.max(1, parsed.settings.minTasksForStreak)
          : 1,
      theme:
        parsed.settings?.theme === 'dark' || parsed.settings?.theme === 'light'
          ? parsed.settings.theme
          : 'system',
    },
    lastActiveDate:
      typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : defaultState.lastActiveDate,
  };
}

/**
 * Safely loads state from localStorage with version migration and fallback.
 */
export function loadState(): DailyStorageState {
  const defaultState = getDefaultState();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return defaultState;
    }
    const serialized = window.localStorage.getItem(STORAGE_KEY);
    if (!serialized) {
      return defaultState;
    }
    const parsed = JSON.parse(serialized) as Partial<DailyStorageState>;
    return normalizeDailyState(parsed);
  } catch (error) {
    console.warn('Daily: Failed to read from localStorage. Using default state.', error);
    return defaultState;
  }
}

/**
 * Safely saves state to localStorage.
 */
export function saveState(state: DailyStorageState): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.warn('Daily: Failed to save to localStorage.', error);
    return false;
  }
}

/**
 * Clears stored data (useful for resets or testing).
 */
export function clearState(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch (error) {
    console.warn('Daily: Failed to clear localStorage.', error);
  }
}
