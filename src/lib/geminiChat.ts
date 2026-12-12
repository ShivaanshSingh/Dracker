import { DailyState } from '../hooks/useDailyState';

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: number;
  isError?: boolean;
  latencyMs?: number;
}

const GEMINI_CHAT_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

export function buildWorkspaceContext(daily: DailyState): string {
  const todayPending = daily.todayTasks
    .filter((t) => !t.completed)
    .map((t) => `${t.title}${t.estimateMinutes ? ` (${t.estimateMinutes}m)` : ''}`);
  const todayDone = daily.todayTasks.filter((t) => t.completed).map((t) => t.title);

  const sheetSummaries = daily.sheets.map((s) => {
    const done = s.rows.filter((r) => r.completed).length;
    const samplePending = s.rows
      .filter((r) => !r.completed)
      .slice(0, 5)
      .map((r) => Object.values(r.cells).filter(Boolean).slice(0, 2).join(' · '))
      .filter(Boolean);
    return `- ${s.title}: ${done}/${s.rows.length} completed${
      samplePending.length > 0
        ? ` (upcoming: ${samplePending.join('; ')})`
        : ''
    }`;
  });

  return [
    'You are the Gemini AI assistant inside Dracker, an executive daily planner, focus timer, and sheet practice tracker.',
    'Style requirements:',
    '- Respond in a concise, direct, and strictly professional tone.',
    '- Never use emojis, emoticons, or decorative icons.',
    '- Write in clean plain text. Do not use markdown asterisks (* or **), bold syntax, or decorative formatting.',
    '- For lists, use simple hyphenated lines (- item) or numbered lines (1. item).',
    '',
    'Workspace state:',
    `Current date: ${daily.currentDate}`,
    `Current streak: ${daily.streaks.currentStreak} days (today completed: ${daily.streaks.isTodayCompleted})`,
    `Today's pending tasks (${todayPending.length}): ${
      todayPending.length > 0 ? todayPending.join(', ') : 'None'
    }`,
    `Today's completed tasks (${todayDone.length}): ${
      todayDone.length > 0 ? todayDone.join(', ') : 'None'
    }`,
    `Imported tracker sheets (${daily.sheets.length}):`,
    sheetSummaries.length > 0 ? sheetSummaries.join('\n') : 'None imported yet.',
  ].join('\n');
}

export function cleanAssistantReply(raw: string): string {
  // Strip pictographic emojis and variation selectors
  let text = raw.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '');
  // Convert leading "* " bullets to clean "- " bullets
  text = text.replace(/^[ \t]*\*[ \t]+/gm, '- ');
  // Strip bold/italic markdown asterisks while preserving arithmetic spacing
  text = text.replace(/\*\*([^\s*][^*]*?[^\s*]|[^\s*])\*\*/g, '$1');
  text = text.replace(/(^|[\s(])\*([^\s*][^*]*?[^\s*]|[^\s*])\*(?=$|[\s.,!?;:)])/gm, '$1$2');
  // Collapse double spaces left after emoji removal (preserving newlines)
  text = text.replace(/[^\S\r\n]{2,}/g, ' ');
  // Trim trailing spaces per line
  text = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .trim();
  return text;
}

export async function sendGeminiChat(options: {
  apiKey: string;
  messages: ChatMessage[];
  systemContext?: string;
}): Promise<{ text: string; latencyMs: number }> {
  const { apiKey, messages, systemContext } = options;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error('Please add your Gemini API key to start chatting.');
  }

  const contents = messages
    .filter((m) => !m.isError && m.text.trim() !== '')
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

  if (contents.length === 0) {
    throw new Error('Please enter a message.');
  }

  const startedAt = Date.now();
  const payload: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: 0.7,
    },
  };

  if (systemContext?.trim()) {
    payload.systemInstruction = {
      parts: [{ text: systemContext.trim() }],
    };
  }

  const response = await fetch(GEMINI_CHAT_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': trimmedKey,
    },
    body: JSON.stringify(payload),
  });

  const latencyMs = Date.now() - startedAt;

  if (!response.ok) {
    let errMsg = `Gemini API error (${response.status})`;
    try {
      const errJson = (await response.json()) as {
        error?: { message?: string };
      };
      if (errJson?.error?.message) {
        errMsg = errJson.error.message;
      }
    } catch {
      // Ignore JSON parse failure
    }
    throw new Error(errMsg);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const replyText = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
    .trim();

  if (!replyText) {
    throw new Error('Gemini returned an empty reply.');
  }

  return { text: cleanAssistantReply(replyText), latencyMs };
}
