import { describe, expect, it } from 'vitest';
import { buildWorkspacePayload, stripUndefined } from '../firestoreSync';
import { getDefaultState } from '../storage';

describe('firestoreSync utilities', () => {
  it('strips undefined fields recursively without touching primitives or null', () => {
    const input = {
      id: 't1',
      title: 'Solve DP',
      estimateMinutes: undefined,
      completedAt: undefined,
      nested: {
        a: 1,
        b: undefined,
        c: null,
      },
      items: [{ x: 'ok', y: undefined }],
    };

    const cleaned = stripUndefined(input);

    expect(cleaned).toEqual({
      id: 't1',
      title: 'Solve DP',
      nested: {
        a: 1,
        c: null,
      },
      items: [{ x: 'ok' }],
    });
    expect('estimateMinutes' in cleaned).toBe(false);
    expect('b' in cleaned.nested).toBe(false);
  });

  it('strips non-finite numbers and invalid empty/reserved Firestore map keys', () => {
    const input = {
      '': 'empty-key',
      __reserved__: 'reserved',
      validKey: 'ok',
      badNum: Number.NaN,
      infNum: Number.POSITIVE_INFINITY,
      arr: [1, Number.NaN, 2],
    };

    const cleaned = stripUndefined(input) as Record<string, unknown>;
    expect(cleaned).toEqual({
      validKey: 'ok',
      arr: [1, 2],
    });
  });

  it('builds a Firestore workspace payload containing sanitized state, streaks, and profile', () => {
    const state = getDefaultState();
    state.todayTasks.push({
      id: 'task-1',
      title: 'Read Firestore docs',
      completed: true,
      priority: 'high',
      createdAt: 1000,
      completedAt: 2000,
      estimateMinutes: undefined,
    });

    const streaks = {
      currentStreak: 3,
      longestStreak: 5,
      totalCompletedDays: 10,
      totalCompletedTasks: 24,
      isTodayCompleted: true,
    };

    const payload = buildWorkspacePayload(state, streaks, {
      email: 'user@example.com',
      displayName: 'Alex',
      photoURL: null,
    });

    expect(payload.streaks).toEqual(streaks);
    expect(payload.profile).toEqual({
      email: 'user@example.com',
      displayName: 'Alex',
      photoURL: null,
    });
    expect(payload.updatedAt).toBeDefined();
    const savedTasks = payload.todayTasks as Array<Record<string, unknown>>;
    expect(savedTasks).toHaveLength(1);
    expect('estimateMinutes' in savedTasks[0]).toBe(false);
  });
});
