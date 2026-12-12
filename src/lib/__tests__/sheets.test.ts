import { afterEach, describe, expect, it, vi } from 'vitest';
import * as XLSX from 'xlsx';
import { parseSpreadsheetBuffer } from '../spreadsheet';
import {
  analyzeSheetsWithGemini,
  buildFallbackSections,
  materializeGeminiPlan,
} from '../geminiSheetParser';

function csvToArrayBuffer(csv: string): ArrayBuffer {
  const bytes = new TextEncoder().encode(csv);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
}

describe('spreadsheet & Gemini sheet parser', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('parses CSV buffers into sheet rows', () => {
    const csv = [
      'Topic,Problem,Difficulty,Resource Link',
      'Arrays,Two Sum,Easy,https://leetcode.com/problems/two-sum/',
      'DP,Climbing Stairs,Easy,https://leetcode.com/problems/climbing-stairs/',
    ].join('\n');

    const sheets = parseSpreadsheetBuffer(csvToArrayBuffer(csv), 'dsa_sheet.csv');
    expect(sheets).toHaveLength(1);
    expect(sheets[0].rows).toHaveLength(3);
    expect(sheets[0].rows[1][1]).toBe('Two Sum');
    expect(sheets[0].rows[1][3]).toBe('https://leetcode.com/problems/two-sum/');
  });

  it('parses Excel workbooks preserving hyperlinks on generic link labels', () => {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([
      ['Problem', 'Link'],
      ['Merge Intervals', 'Solve'],
    ]);
    ws['B2'].l = { Target: 'https://leetcode.com/problems/merge-intervals/' };
    XLSX.utils.book_append_sheet(wb, ws, 'DSA Practice');
    const out = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;

    const sheets = parseSpreadsheetBuffer(out, 'dsa.xlsx');
    expect(sheets).toHaveLength(1);
    expect(sheets[0].sheetName).toBe('DSA Practice');
    expect(sheets[0].rows[1][1]).toBe(
      'https://leetcode.com/problems/merge-intervals/'
    );
  });

  it('builds fallback sections while removing redundant Status columns', () => {
    const csv = [
      'Topic,Problem,Difficulty,Link,Status',
      'Arrays,Two Sum,Easy,https://leetcode.com/problems/two-sum/,Done',
      'Graphs,Number of Islands,Medium,https://leetcode.com/problems/number-of-islands/,Todo',
    ].join('\n');

    const parsed = parseSpreadsheetBuffer(csvToArrayBuffer(csv), 'DSA Practice.csv');
    const sections = buildFallbackSections(parsed, 'DSA Practice.csv');

    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBe('DSA Practice');
    expect(sections[0].columns.map((c) => c.label)).toEqual([
      'Topic',
      'Problem',
      'Difficulty',
      'Link',
    ]);
    expect(sections[0].columns.find((c) => c.label === 'Link')?.type).toBe('link');
    expect(sections[0].columns.find((c) => c.label === 'Difficulty')?.type).toBe(
      'badge'
    );
    expect(sections[0].rows).toHaveLength(2);
  });

  it('materializes Gemini plan including pre-completed status markers', () => {
    const csv = [
      'Section,Topic,Problem,Difficulty,Link,Done',
      'DSA Practice,Arrays,Two Sum,Easy,https://leetcode.com/problems/two-sum/,Yes',
      'DSA Practice,Trees,Invert Binary Tree,Easy,https://leetcode.com/problems/invert-binary-tree/,No',
      'System Design,Caching,Design LRU Cache,Medium,https://example.com/lru,No',
    ].join('\n');

    const parsed = parseSpreadsheetBuffer(csvToArrayBuffer(csv), 'prep.csv');
    const sections = materializeGeminiPlan(
      parsed,
      {
        sections: [
          {
            sheetIndex: 0,
            title: 'DSA Practice',
            description: 'Core DSA problems',
            headerRowIndex: 0,
            dataStartRowIndex: 1,
            sectionFilterColumnIndex: 0,
            sectionFilterValue: 'DSA Practice',
            statusColumnIndex: 5,
            columns: [
              { sourceColumnIndex: 1, key: 'topic', label: 'Topic', type: 'badge' },
              { sourceColumnIndex: 2, key: 'problem', label: 'Problem', type: 'text' },
              { sourceColumnIndex: 3, key: 'difficulty', label: 'Difficulty', type: 'badge' },
              { sourceColumnIndex: 4, key: 'link', label: 'Resource', type: 'link' },
            ],
          },
        ],
      },
      'prep.csv'
    );

    expect(sections).toHaveLength(1);
    expect(sections[0].title).toBe('DSA Practice');
    expect(sections[0].rows).toHaveLength(2);
    expect(sections[0].rows[0].completed).toBe(true);
    expect(sections[0].rows[1].completed).toBe(false);
    expect(sections[0].rows[0].cells.problem).toBe('Two Sum');
  });

  it('analyzes a sheet via Gemini API response', async () => {
    const csv = [
      'Topic,Problem,Resource',
      'Arrays,Best Time to Buy and Sell Stock,https://leetcode.com/problems/best-time-to-buy-and-sell-stock/',
    ].join('\n');
    const parsed = parseSpreadsheetBuffer(csvToArrayBuffer(csv), 'dsa.csv');

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    collectionTitle: 'DSA Practice',
                    collectionDescription: 'Core DSA workbook',
                    sections: [
                      {
                        sheetIndex: 0,
                        title: 'Question Bank',
                        description: 'DSA problems and links',
                        headerRowIndex: 0,
                        dataStartRowIndex: 1,
                        columns: [
                          {
                            sourceColumnIndex: 0,
                            key: 'topic',
                            label: 'Topic',
                            type: 'badge',
                          },
                          {
                            sourceColumnIndex: 1,
                            key: 'problem',
                            label: 'Problem',
                            type: 'text',
                          },
                          {
                            sourceColumnIndex: 2,
                            key: 'resource',
                            label: 'Resource',
                            type: 'link',
                          },
                        ],
                      },
                    ],
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    vi.stubGlobal('fetch', mockFetch);

    const sections = await analyzeSheetsWithGemini({
      apiKey: 'test-gemini-key',
      fileName: 'dsa.csv',
      parsedSheets: parsed,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(sections).toHaveLength(1);
    expect(sections[0].collectionTitle).toBe('DSA Practice');
    expect(sections[0].collectionId).toBeTruthy();
    expect(sections[0].title).toBe('Question Bank');
    expect(sections[0].rows[0].cells.problem).toBe(
      'Best Time to Buy and Sell Stock'
    );
  });
});
