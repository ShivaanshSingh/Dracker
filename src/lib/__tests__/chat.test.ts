import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildWorkspaceContext,
  ChatMessage,
  cleanAssistantReply,
  sendGeminiChat,
} from '../geminiChat';
import { DailyState } from '../../hooks/useDailyState';

function makeMockDailyState(): DailyState {
  return {
    todayTasks: [
      {
        id: 't1',
        title: 'Solve Two Sum',
        completed: false,
        estimateMinutes: 30,
        priority: 'high',
        createdAt: 1000,
      },
    ],
    history: {},
    sheets: [
      {
        id: 's1',
        title: 'DSA Practice',
        sourceFileName: 'dsa.csv',
        createdAt: 1000,
        columns: [{ key: 'problem', label: 'Problem', type: 'text' }],
        rows: [
          { id: 'r1', completed: true, cells: { problem: 'Two Sum' } },
          { id: 'r2', completed: false, cells: { problem: 'Valid Parentheses' } },
        ],
      },
    ],
    settings: { minTasksForStreak: 1, theme: 'dark' },
    currentDate: '2026-12-12',
    streaks: {
      currentStreak: 2,
      longestStreak: 5,
      totalCompletedDays: 5,
      totalCompletedTasks: 12,
      isTodayCompleted: false,
    },
    isLoaded: true,
    syncStatus: 'local',
    syncError: null,
    hasPendingRollover: false,
    rolloverTasks: [],
    addTask: () => {},
    updateTask: () => {},
    deleteTask: () => {},
    toggleTask: () => {},
    reorderTask: () => {},
    moveTask: () => {},
    clearCompletedTasks: () => {},
    acceptRollover: () => {},
    dismissRollover: () => {},
    addSheetSections: () => {},
    toggleSheetRow: () => {},
    deleteSheetSection: () => {},
    deleteSheetCollection: () => {},
    updateSettings: () => {},
    resetAllData: () => {},
    importGuestWorkspace: () => {},
  };
}

describe('geminiChat service', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('builds workspace context summarizing tasks, streaks, and sheets', () => {
    const context = buildWorkspaceContext(makeMockDailyState());
    expect(context).toContain('Solve Two Sum (30m)');
    expect(context).toContain('Current streak: 2 days');
    expect(context).toContain('DSA Practice: 1/2 completed');
    expect(context).toContain('Valid Parentheses');
  });

  it('sends multi-turn chat messages to Gemini and returns reply', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [{ text: 'Connection verified! Ready to help.' }],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const messages: ChatMessage[] = [
      { id: '1', role: 'user', text: 'Test connection', createdAt: 1 },
    ];

    const result = await sendGeminiChat({
      apiKey: 'AIza-test',
      messages,
      systemContext: 'Workspace context',
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toContain('gemini-3.5-flash-lite');
    expect(result.text).toBe('Connection verified! Ready to help.');
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('throws clear error when Gemini API returns error response', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        error: { message: 'API key not valid. Please pass a valid API key.' },
      }),
    });
    vi.stubGlobal('fetch', mockFetch);

    const messages: ChatMessage[] = [
      { id: '1', role: 'user', text: 'Hello', createdAt: 1 },
    ];

    await expect(
      sendGeminiChat({ apiKey: 'bad-key', messages })
    ).rejects.toThrow('API key not valid');
  });

  it('strips emojis and markdown asterisks for clean professional replies', () => {
    const raw = [
      'Connection successful! ✨ Ready to help 🚀',
      '* **Streak:** 0 days',
      '* **Tasks:** 2 * 3 * 4 checks',
      'Focus on *important* items first.',
    ].join('\n');

    const cleaned = cleanAssistantReply(raw);
    expect(cleaned).not.toContain('✨');
    expect(cleaned).not.toContain('🚀');
    expect(cleaned).not.toContain('**');
    expect(cleaned).toContain('- Streak: 0 days');
    expect(cleaned).toContain('- Tasks: 2 * 3 * 4 checks');
    expect(cleaned).toContain('Focus on important items first.');
  });
});
