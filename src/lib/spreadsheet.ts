import * as XLSX from 'xlsx';

export interface ParsedSpreadsheetSheet {
  sheetName: string;
  rows: string[][];
}

const GENERIC_LINK_LABELS = new Set([
  'link',
  'url',
  'solve',
  'practice',
  'problem',
  'article',
  'video',
  'solution',
  'leetcode',
  'gfg',
  'coding ninjas',
  'code',
  'notes',
  'resource',
  'click',
  'open',
]);

function extractCellValue(sheet: XLSX.WorkSheet, row: number, col: number): string {
  const addr = XLSX.utils.encode_cell({ r: row, c: col });
  const cell = sheet[addr] as XLSX.CellObject | undefined;
  if (!cell) return '';

  const text = cell.w !== undefined ? String(cell.w).trim() : cell.v !== undefined ? String(cell.v).trim() : '';
  const hyperlink = cell.l?.Target ? String(cell.l.Target).trim() : '';

  if (hyperlink && /^https?:\/\//i.test(hyperlink)) {
    if (!text || GENERIC_LINK_LABELS.has(text.toLowerCase())) {
      return hyperlink;
    }
    if (!/^https?:\/\//i.test(text)) {
      return `${text} (${hyperlink})`;
    }
  }

  return text;
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  _fileName: string
): ParsedSpreadsheetSheet[] {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheets: ParsedSpreadsheetSheet[] = [];

  for (const sheetName of workbook.SheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet || !worksheet['!ref']) continue;

    const range = XLSX.utils.decode_range(worksheet['!ref']);
    const rows: string[][] = [];

    for (let r = range.s.r; r <= range.e.r; r++) {
      const rowValues: string[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) {
        rowValues.push(extractCellValue(worksheet, r, c));
      }
      // Trim trailing empty cells
      while (rowValues.length > 0 && rowValues[rowValues.length - 1] === '') {
        rowValues.pop();
      }
      if (rowValues.some((cell) => cell !== '')) {
        rows.push(rowValues);
      }
    }

    if (rows.length > 0) {
      sheets.push({ sheetName, rows });
    }
  }

  return sheets;
}

export async function parseSpreadsheetFile(
  file: File
): Promise<ParsedSpreadsheetSheet[]> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}
