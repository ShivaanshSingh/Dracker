import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  clearState,
  getDefaultState,
  loadState,
  saveState,
  STORAGE_VERSION,
} from '../storage';

describe('storage utilities', () => {
  const originalWindow = globalThis.window;

  beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: {
        localStorage: {
          getItem: (key: string) => store.get(key) ?? null,
          setItem: (key: string, value: string) => {
            store.set(key, value);
          },
          removeItem: (key: string) => {
            store.delete(key);
          },
        },
      },
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: originalWindow,
    });
  });

  it('returns default state when storage is empty', () => {
    const state = loadState();
    expect(state.version).toBe(STORAGE_VERSION);
    expect(state.todayTasks).toEqual([]);
    expect(state.settings).toEqual({ minTasksForStreak: 1, theme: 'system' });
  });

  it('saves, loads, and clears state cleanly', () => {
    const state = getDefaultState();
    state.settings.theme = 'dark';
    state.settings.minTasksForStreak = 3;
    state.todayTasks.push({
      id: 't1',
      title: 'Write tests',
      completed: false,
      priority: 'high',
      createdAt: 1234,
    });

    expect(saveState(state)).toBe(true);
    const loaded = loadState();
    expect(loaded.settings.theme).toBe('dark');
    expect(loaded.settings.minTasksForStreak).toBe(3);
    expect(loaded.todayTasks).toHaveLength(1);
    expect(loaded.todayTasks[0].title).toBe('Write tests');

    clearState();
    const afterClear = loadState();
    expect(afterClear.todayTasks).toEqual([]);
  });

  it('falls back safely on corrupted JSON', () => {
    window.localStorage.setItem('daily_app_state_v1', '{not-valid-json');
    const state = loadState();
    expect(state.version).toBe(STORAGE_VERSION);
    expect(state.todayTasks).toEqual([]);
  });
});
