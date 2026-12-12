import { SheetColumn, SheetColumnType, SheetRow, SheetSection } from '../types';
import { ParsedSpreadsheetSheet } from './spreadsheet';

export interface GeminiPlannedColumn {
  sourceColumnIndex: number;
  key: string;
  label: string;
  type: SheetColumnType;
}

export interface GeminiPlannedSection {
  sheetIndex: number;
  title: string;
  description?: string;
  headerRowIndex: number;
  dataStartRowIndex: number;
  dataEndRowIndex?: number | null;
  sectionFilterColumnIndex?: number | null;
  sectionFilterValue?: string | null;
  statusColumnIndex?: number | null;
  columns: GeminiPlannedColumn[];
}

export interface GeminiAnalysisResponse {
  collectionTitle?: string;
  collectionDescription?: string;
  sections: GeminiPlannedSection[];
}

const GEMINI_API_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent';

function sanitizeKey(raw: string, fallbackIndex: number): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || `col_${fallbackIndex}`;
}

function isUrlLike(value: string): boolean {
  return /https?:\/\/\S+/i.test(value);
}

function inferColumnType(label: string, sampleValues: string[]): SheetColumnType {
  const lower = label.toLowerCase();
  if (
    lower.includes('link') ||
    lower.includes('url') ||
    lower.includes('resource') ||
    lower.includes('video') ||
    lower.includes('article') ||
    lower.includes('solution') ||
    lower.includes('leetcode') ||
    lower.includes('gfg') ||
    sampleValues.some((v) => isUrlLike(v))
  ) {
    return 'link';
  }
  if (
    lower.includes('difficulty') ||
    lower.includes('level') ||
    lower.includes('topic') ||
    lower.includes('category') ||
    lower.includes('tag') ||
    lower.includes('pattern') ||
    lower.includes('company')
  ) {
    return 'badge';
  }
  if (
    sampleValues.length > 0 &&
    sampleValues.every((v) => v === '' || /^-?\d+(\.\d+)?$/.test(v))
  ) {
    return 'number';
  }
  return 'text';
}

function isCompletedMarker(val: string): boolean {
  const norm = val.trim().toLowerCase();
  return (
    norm === 'done' ||
    norm === 'completed' ||
    norm === 'yes' ||
    norm === 'true' ||
    norm === '1' ||
    norm === '✓' ||
    norm === '✔' ||
    norm === 'x'
  );
}

function makeUniqueId(prefix: string, index: number): string {
  return `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).substring(2, 7)}`;
}

function deriveCollectionTitle(sourceFileName: string): string {
  const cleaned = sourceFileName
    .replace(/\.(csv|tsv|xlsx|xls)$/i, '')
    .replace(/\s*\(\d+\)\s*$/, '')
    .replace(/[_-]+/g, ' ')
    .trim();
  return cleaned || 'Imported Sheet';
}

export function materializeGeminiPlan(
  parsedSheets: ParsedSpreadsheetSheet[],
  plan: GeminiAnalysisResponse,
  sourceFileName: string
): SheetSection[] {
  const now = Date.now();
  const collectionId = makeUniqueId('col', 0);
  const collectionTitle =
    plan.collectionTitle?.trim() || deriveCollectionTitle(sourceFileName);
  const collectionDescription = plan.collectionDescription?.trim() || undefined;
  const sections: SheetSection[] = [];

  plan.sections.forEach((sec, secIdx) => {
    const sheet = parsedSheets[sec.sheetIndex] ?? parsedSheets[0];
    if (!sheet) return;

    const validColumns: (SheetColumn & { sourceColumnIndex: number })[] = [];
    const seenKeys = new Set<string>();

    (sec.columns || []).forEach((col, colIdx) => {
      if (
        typeof col.sourceColumnIndex !== 'number' ||
        col.sourceColumnIndex < 0
      ) {
        return;
      }
      let key = sanitizeKey(col.key || col.label || '', colIdx);
      while (seenKeys.has(key)) {
        key = `${key}_${colIdx}`;
      }
      seenKeys.add(key);

      const type: SheetColumnType =
        col.type === 'link' ||
        col.type === 'badge' ||
        col.type === 'number' ||
        col.type === 'text'
          ? col.type
          : 'text';

      validColumns.push({
        key,
        label: (col.label || `Column ${colIdx + 1}`).trim(),
        type,
        sourceColumnIndex: col.sourceColumnIndex,
      });
    });

    if (validColumns.length === 0) return;

    const startIdx = Math.max(0, sec.dataStartRowIndex ?? 1);
    const endIdx =
      typeof sec.dataEndRowIndex === 'number' && sec.dataEndRowIndex >= startIdx
        ? Math.min(sheet.rows.length - 1, sec.dataEndRowIndex)
        : sheet.rows.length - 1;

    const rows: SheetRow[] = [];
    for (let r = startIdx; r <= endIdx; r++) {
      const rawRow = sheet.rows[r];
      if (!rawRow) continue;

      if (
        typeof sec.sectionFilterColumnIndex === 'number' &&
        sec.sectionFilterValue
      ) {
        const cellVal = (rawRow[sec.sectionFilterColumnIndex] ?? '').trim();
        if (
          cellVal.toLowerCase() !== sec.sectionFilterValue.trim().toLowerCase()
        ) {
          continue;
        }
      }

      const cells: Record<string, string> = {};
      let hasNonEmpty = false;

      for (const col of validColumns) {
        const val = (rawRow[col.sourceColumnIndex] ?? '').trim();
        cells[col.key] = val;
        if (val !== '') hasNonEmpty = true;
      }

      if (!hasNonEmpty) continue;

      // Skip repeated header rows inside data
      const matchesHeader = validColumns.every(
        (col) => cells[col.key].toLowerCase() === col.label.toLowerCase()
      );
      if (matchesHeader) continue;

      const statusVal =
        typeof sec.statusColumnIndex === 'number'
          ? rawRow[sec.statusColumnIndex] ?? ''
          : '';
      const completed = statusVal ? isCompletedMarker(statusVal) : false;

      rows.push({
        id: makeUniqueId(`row-${secIdx}`, rows.length),
        completed,
        completedAt: completed ? now : undefined,
        cells,
      });
    }

    if (rows.length === 0) return;

    sections.push({
      id: makeUniqueId('section', secIdx),
      collectionId,
      collectionTitle,
      collectionDescription,
      title: (sec.title || sheet.sheetName || sourceFileName).trim(),
      description: sec.description?.trim() || undefined,
      sourceFileName,
      createdAt: now + secIdx,
      columns: validColumns.map(({ key, label, type }) => ({ key, label, type })),
      rows,
    });
  });

  return sections;
}

export function buildFallbackSections(
  parsedSheets: ParsedSpreadsheetSheet[],
  sourceFileName: string
): SheetSection[] {
  const now = Date.now();
  const collectionId = makeUniqueId('col', 0);
  const collectionTitle = deriveCollectionTitle(sourceFileName);
  const baseName = collectionTitle;
  const sections: SheetSection[] = [];

  parsedSheets.forEach((sheet, sheetIdx) => {
    if (sheet.rows.length < 2) return;

    // Pick first row with >= 2 non-empty cells as header
    let headerIdx = sheet.rows.findIndex(
      (r) => r.filter((c) => c.trim() !== '').length >= 2
    );
    if (headerIdx === -1) headerIdx = 0;

    const headerRow = sheet.rows[headerIdx];
    const dataRows = sheet.rows.slice(headerIdx + 1);
    if (dataRows.length === 0) return;

    const seenKeys = new Set<string>();
    const columns: (SheetColumn & { sourceColumnIndex: number })[] = [];

    headerRow.forEach((rawLabel, colIdx) => {
      const label = rawLabel.trim() || `Column ${colIdx + 1}`;
      const lower = label.toLowerCase();
      // Skip redundant status/checkbox columns because Dracker provides checkboxes
      if (
        lower === 'status' ||
        lower === 'done' ||
        lower === 'completed' ||
        lower === 'checkbox'
      ) {
        return;
      }

      const samples = dataRows
        .slice(0, 15)
        .map((r) => (r[colIdx] ?? '').trim())
        .filter(Boolean);

      let key = sanitizeKey(label, colIdx);
      while (seenKeys.has(key)) {
        key = `${key}_${colIdx}`;
      }
      seenKeys.add(key);

      columns.push({
        key,
        label,
        type: inferColumnType(label, samples),
        sourceColumnIndex: colIdx,
      });
    });

    if (columns.length === 0) return;

    const rows: SheetRow[] = [];
    dataRows.forEach((rawRow, rIdx) => {
      const cells: Record<string, string> = {};
      let hasContent = false;
      for (const col of columns) {
        const val = (rawRow[col.sourceColumnIndex] ?? '').trim();
        cells[col.key] = val;
        if (val !== '') hasContent = true;
      }
      if (!hasContent) return;
      rows.push({
        id: makeUniqueId(`row-${sheetIdx}`, rIdx),
        completed: false,
        cells,
      });
    });

    if (rows.length === 0) return;

    const title =
      parsedSheets.length === 1
        ? baseName || sheet.sheetName || 'Imported Sheet'
        : sheet.sheetName || `${baseName} (${sheetIdx + 1})`;

    sections.push({
      id: makeUniqueId('section', sheetIdx),
      collectionId,
      collectionTitle,
      title,
      sourceFileName,
      createdAt: now + sheetIdx,
      columns: columns.map(({ key, label, type }) => ({ key, label, type })),
      rows,
    });
  });

  return sections;
}

export async function analyzeSheetsWithGemini(options: {
  apiKey: string;
  fileName: string;
  parsedSheets: ParsedSpreadsheetSheet[];
  userInstruction?: string;
}): Promise<SheetSection[]> {
  const { apiKey, fileName, parsedSheets, userInstruction } = options;
  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      'Gemini API key is not configured. Set VITE_GEMINI_API_KEY in .env or CODE_GEMINI_API_KEY in src/lib/geminiConfig.ts.'
    );
  }
  if (parsedSheets.length === 0) {
    throw new Error('No readable rows were found in the uploaded file.');
  }

  const sampleLimit = parsedSheets.length > 3 ? 15 : 35;
  const preview = parsedSheets.map((sheet, idx) => ({
    sheetIndex: idx,
    sheetName: sheet.sheetName,
    totalRows: sheet.rows.length,
    sampleRows: sheet.rows.slice(0, sampleLimit).map((row, rowIndex) => ({
      rowIndex,
      cells: row.map((cell) =>
        cell.length > 180 ? `${cell.slice(0, 177)}...` : cell
      ),
    })),
  }));

  const prompt = [
    'You are an assistant that converts uploaded CSV/Excel spreadsheets into clean interactive checklist sections for a daily productivity & practice app.',
    `Uploaded file name: "${fileName}"`,
    userInstruction?.trim()
      ? `User preference/context: "${userInstruction.trim()}"`
      : '',
    '',
    'Analyze the spreadsheet preview below and return a JSON object with a top-level "collectionTitle", "collectionDescription", and a "sections" array.',
    'Rules:',
    '1. Set "collectionTitle" to a clean, appropriate name for the whole uploaded file (for example, "DSA Practice" if it contains DSA prep problems/plans, or "System Design Prep", etc.) and "collectionDescription" to a concise 1-sentence summary of the workbook.',
    '2. Name each item in "sections" clearly for its specific part/tab (for example, "20-Day Prep Plan", "Question Bank", "Patterns").',
    '3. Identify the actual table header row index (`headerRowIndex`) and first data row index (`dataStartRowIndex`). Ignore title banners or blank rows.',
    '4. Select only the useful, necessary columns (`columns`). Exclude redundant serial-number-only columns or existing "Done/Status" checkbox columns (put a checkbox/done column index in `statusColumnIndex` if one exists, otherwise null).',
    '5. For each column, specify:',
    '   - `sourceColumnIndex` (0-based column index from the sample rows)',
    '   - `key` (snake_case identifier)',
    '   - `label` (clean display header)',
    '   - `type`: one of "text", "link", "badge", "number". Use "link" for URLs/resources/articles/videos, "badge" for difficulty/topic/category/tags.',
    '6. If a single sheet contains a clear grouping column or distinct workbook tabs, return 1 clean section per tab/part.',
    '',
    'Required JSON schema:',
    '{',
    '  "collectionTitle": "DSA Practice",',
    '  "collectionDescription": "Structured DSA preparation roadmap and question bank.",',
    '  "sections": [',
    '    {',
    '      "sheetIndex": 0,',
    '      "title": "DSA Practice",',
    '      "description": "Short 1-sentence summary of this tracker",',
    '      "headerRowIndex": 0,',
    '      "dataStartRowIndex": 1,',
    '      "dataEndRowIndex": null,',
    '      "sectionFilterColumnIndex": null,',
    '      "sectionFilterValue": null,',
    '      "statusColumnIndex": null,',
    '      "columns": [',
    '        { "sourceColumnIndex": 0, "key": "topic", "label": "Topic", "type": "badge" }',
    '      ]',
    '    }',
    '  ]',
    '}',
    '',
    'Spreadsheet preview:',
    JSON.stringify(preview),
  ]
    .filter(Boolean)
    .join('\n');

  const response = await fetch(GEMINI_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': trimmedKey,
    },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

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
      // Ignore parse error
    }
    throw new Error(errMsg);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response.');
  }

  let parsedPlan: GeminiAnalysisResponse;
  try {
    parsedPlan = JSON.parse(rawText) as GeminiAnalysisResponse;
  } catch {
    throw new Error('Failed to parse Gemini JSON output.');
  }

  if (!parsedPlan || !Array.isArray(parsedPlan.sections)) {
    throw new Error('Gemini response did not contain any sections.');
  }

  const sections = materializeGeminiPlan(parsedSheets, parsedPlan, fileName);
  if (sections.length === 0) {
    return buildFallbackSections(parsedSheets, fileName);
  }
  return sections;
}
