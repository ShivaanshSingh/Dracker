import { strFromU8, unzipSync } from 'fflate';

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

function formatCellWithHyperlink(text: string, hyperlink: string): string {
  const cleanText = text.trim();
  const cleanLink = hyperlink.trim();

  if (cleanLink && /^https?:\/\//i.test(cleanLink)) {
    if (!cleanText || GENERIC_LINK_LABELS.has(cleanText.toLowerCase())) {
      return cleanLink;
    }
    if (!/^https?:\/\//i.test(cleanText)) {
      return `${cleanText} (${cleanLink})`;
    }
  }

  return cleanText;
}

function decodeXmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  return input.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (full, entity: string) => {
    switch (entity) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      default:
        if (entity.startsWith('#x')) {
          const code = Number.parseInt(entity.slice(2), 16);
          return Number.isFinite(code) ? String.fromCodePoint(code) : full;
        }
        if (entity.startsWith('#')) {
          const code = Number.parseInt(entity.slice(1), 10);
          return Number.isFinite(code) ? String.fromCodePoint(code) : full;
        }
        return full;
    }
  });
}

function parseXmlAttributes(attrText: string): Map<string, string> {
  const attrs = new Map<string, string>();
  const attrRegex = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrText)) !== null) {
    const key = match[1];
    const val = decodeXmlEntities(match[2] ?? match[3] ?? '');
    attrs.set(key, val);
  }
  return attrs;
}

function stripTagsAndDecode(xmlFragment: string): string {
  return decodeXmlEntities(xmlFragment.replace(/<[^>]*>/g, ''));
}

function extractTextRuns(fragment: string): string {
  const parts: string[] = [];
  const tRegex = /<(?:[a-zA-Z0-9_-]+:)?t(?:\s+[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?t>/g;
  let match: RegExpExecArray | null;
  while ((match = tRegex.exec(fragment)) !== null) {
    parts.push(decodeXmlEntities(match[1]));
  }
  if (parts.length > 0) {
    return parts.join('');
  }
  return stripTagsAndDecode(fragment);
}

function parseSharedStrings(xml: string): string[] {
  const strings: string[] = [];
  const siRegex = /<(?:[a-zA-Z0-9_-]+:)?si(?:\s+[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?si>/g;
  let match: RegExpExecArray | null;
  while ((match = siRegex.exec(xml)) !== null) {
    strings.push(extractTextRuns(match[1]));
  }
  return strings;
}

function parseRelationships(xml: string): Map<string, string> {
  const rels = new Map<string, string>();
  const relRegex = /<(?:[a-zA-Z0-9_-]+:)?Relationship\s+([^>]*?)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = relRegex.exec(xml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    const id = attrs.get('Id');
    const target = attrs.get('Target');
    if (id && target) {
      rels.set(id, target);
    }
  }
  return rels;
}

function normalizeZipPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
}

function resolveTargetPath(baseDir: string, target: string): string {
  if (target.startsWith('/')) {
    return normalizeZipPath(target);
  }
  const combined = `${baseDir}${target}`.split('/');
  const resolved: string[] = [];
  for (const part of combined) {
    if (!part || part === '.') continue;
    if (part === '..') {
      resolved.pop();
    } else {
      resolved.push(part);
    }
  }
  return resolved.join('/').toLowerCase();
}

function decodeCellRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Za-z]+)([0-9]+)$/.exec(ref.trim());
  if (!match) return null;
  const colLetters = match[1].toUpperCase();
  const rowNum = Number.parseInt(match[2], 10);
  if (!Number.isFinite(rowNum) || rowNum < 1) return null;

  let col = 0;
  for (let i = 0; i < colLetters.length; i++) {
    col = col * 26 + (colLetters.charCodeAt(i) - 64);
  }
  return { row: rowNum - 1, col: col - 1 };
}

function parseWorksheetHyperlinks(
  sheetXml: string,
  rels: Map<string, string>
): Map<string, string> {
  const links = new Map<string, string>();
  const linkRegex = /<(?:[a-zA-Z0-9_-]+:)?hyperlink\s+([^>]*?)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = linkRegex.exec(sheetXml)) !== null) {
    const attrs = parseXmlAttributes(match[1]);
    const ref = attrs.get('ref')?.toUpperCase();
    const rId = attrs.get('r:id') ?? attrs.get('id');
    if (!ref || !rId) continue;
    const target = rels.get(rId);
    if (target) {
      links.set(ref, target);
    }
  }
  return links;
}

function parseWorksheetRows(
  sheetXml: string,
  sharedStrings: string[],
  hyperlinks: Map<string, string>
): string[][] {
  const rowMap = new Map<number, string[]>();
  const rowRegex = /<(?:[a-zA-Z0-9_-]+:)?row\b([^>]*)>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?row>/g;
  const cellRegex = /<(?:[a-zA-Z0-9_-]+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?c>)/g;
  const vRegex = /<(?:[a-zA-Z0-9_-]+:)?v(?:\s+[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?v>/;
  const isRegex = /<(?:[a-zA-Z0-9_-]+:)?is(?:\s+[^>]*)?>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?is>/;

  let fallbackRowIdx = 0;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    const rowAttrs = parseXmlAttributes(rowMatch[1]);
    const rAttr = rowAttrs.get('r');
    const rowIdx = rAttr ? Math.max(0, Number.parseInt(rAttr, 10) - 1) : fallbackRowIdx;
    fallbackRowIdx = rowIdx + 1;

    const rowBody = rowMatch[2];
    const rowValues: string[] = rowMap.get(rowIdx) ?? [];
    let fallbackColIdx = 0;

    cellRegex.lastIndex = 0;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowBody)) !== null) {
      const cellAttrs = parseXmlAttributes(cellMatch[1]);
      const cellBody = cellMatch[2] ?? '';
      const cellRef = cellAttrs.get('r')?.toUpperCase();
      const coords = cellRef ? decodeCellRef(cellRef) : null;
      const colIdx = coords ? coords.col : fallbackColIdx;
      fallbackColIdx = colIdx + 1;

      const cellType = cellAttrs.get('t') ?? '';
      let text = '';

      if (cellType === 'inlineStr') {
        const isMatch = isRegex.exec(cellBody);
        text = isMatch ? extractTextRuns(isMatch[1]) : '';
      } else {
        const vMatch = vRegex.exec(cellBody);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]) : '';
        if (cellType === 's') {
          const idx = Number.parseInt(rawVal, 10);
          text = Number.isFinite(idx) && sharedStrings[idx] !== undefined ? sharedStrings[idx] : '';
        } else if (cellType === 'b') {
          text = rawVal === '1' ? 'TRUE' : rawVal === '0' ? 'FALSE' : rawVal;
        } else {
          text = rawVal;
        }
      }

      const hyperlink = cellRef ? (hyperlinks.get(cellRef) ?? '') : '';
      const formatted = formatCellWithHyperlink(text, hyperlink);

      while (rowValues.length <= colIdx) {
        rowValues.push('');
      }
      rowValues[colIdx] = formatted;
    }

    rowMap.set(rowIdx, rowValues);
  }

  const sortedRowIndices = Array.from(rowMap.keys()).sort((a, b) => a - b);
  const rows: string[][] = [];
  for (const rIdx of sortedRowIndices) {
    const rowValues = [...(rowMap.get(rIdx) ?? [])];
    while (rowValues.length > 0 && rowValues[rowValues.length - 1] === '') {
      rowValues.pop();
    }
    if (rowValues.some((cell) => cell !== '')) {
      rows.push(rowValues);
    }
  }
  return rows;
}

function parseXlsxBuffer(buffer: ArrayBuffer): ParsedSpreadsheetSheet[] {
  const rawEntries = unzipSync(new Uint8Array(buffer));
  const entries = new Map<string, Uint8Array>();
  for (const [key, val] of Object.entries(rawEntries)) {
    entries.set(normalizeZipPath(key), val);
  }

  const readEntryText = (path: string): string | null => {
    const bytes = entries.get(normalizeZipPath(path));
    return bytes ? strFromU8(bytes) : null;
  };

  const sharedStringsXml = readEntryText('xl/sharedStrings.xml');
  const sharedStrings = sharedStringsXml ? parseSharedStrings(sharedStringsXml) : [];

  const workbookXml = readEntryText('xl/workbook.xml');
  if (!workbookXml) {
    throw new Error('Invalid Excel (.xlsx) file: missing workbook.xml.');
  }

  const wbRelsXml = readEntryText('xl/_rels/workbook.xml.rels');
  const wbRels = wbRelsXml ? parseRelationships(wbRelsXml) : new Map<string, string>();

  const sheetSpecs: Array<{ name: string; path: string }> = [];
  const sheetTagRegex = /<(?:[a-zA-Z0-9_-]+:)?sheet\s+([^>]*?)\/?>/g;
  let sheetMatch: RegExpExecArray | null;
  let fallbackSheetNum = 1;
  while ((sheetMatch = sheetTagRegex.exec(workbookXml)) !== null) {
    const attrs = parseXmlAttributes(sheetMatch[1]);
    const name = attrs.get('name') ?? `Sheet${fallbackSheetNum}`;
    const rId = attrs.get('r:id') ?? attrs.get('id');
    const relTarget = rId ? wbRels.get(rId) : undefined;
    const path = relTarget
      ? resolveTargetPath('xl/', relTarget)
      : `xl/worksheets/sheet${fallbackSheetNum}.xml`;
    sheetSpecs.push({ name, path });
    fallbackSheetNum++;
  }

  const sheets: ParsedSpreadsheetSheet[] = [];
  for (const spec of sheetSpecs) {
    const sheetXml = readEntryText(spec.path);
    if (!sheetXml) continue;

    const lastSlash = spec.path.lastIndexOf('/');
    const dir = lastSlash >= 0 ? spec.path.slice(0, lastSlash + 1) : '';
    const file = lastSlash >= 0 ? spec.path.slice(lastSlash + 1) : spec.path;
    const relsPath = `${dir}_rels/${file}.rels`;
    const sheetRelsXml = readEntryText(relsPath);
    const sheetRels = sheetRelsXml ? parseRelationships(sheetRelsXml) : new Map<string, string>();
    const hyperlinks = parseWorksheetHyperlinks(sheetXml, sheetRels);

    const rows = parseWorksheetRows(sheetXml, sharedStrings, hyperlinks);
    if (rows.length > 0) {
      sheets.push({ sheetName: spec.name, rows });
    }
  }

  return sheets;
}

function parseDelimitedText(text: string, delimiter: string): string[][] {
  const cleanText = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i++) {
    const ch = cleanText[i];

    if (inQuotes) {
      if (ch === '"') {
        if (cleanText[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && cleanText[i + 1] === '\n') {
        i++;
      }
      currentRow.push(currentField.trim());
      currentField = '';
      while (currentRow.length > 0 && currentRow[currentRow.length - 1] === '') {
        currentRow.pop();
      }
      if (currentRow.some((cell) => cell !== '')) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += ch;
    }
  }

  if (currentField !== '' || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    while (currentRow.length > 0 && currentRow[currentRow.length - 1] === '') {
      currentRow.pop();
    }
    if (currentRow.some((cell) => cell !== '')) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function isZipBuffer(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07) &&
    (bytes[3] === 0x04 || bytes[3] === 0x06 || bytes[3] === 0x08)
  );
}

function isLegacyXlsBuffer(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  );
}

export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string
): ParsedSpreadsheetSheet[] {
  const bytes = new Uint8Array(buffer);

  if (isZipBuffer(bytes)) {
    return parseXlsxBuffer(buffer);
  }

  if (isLegacyXlsBuffer(bytes)) {
    throw new Error(
      'Legacy binary .xls files are not supported. Please export or save the spreadsheet as .xlsx or .csv.'
    );
  }

  const text = new TextDecoder('utf-8').decode(bytes);
  const lowerName = fileName.toLowerCase();
  const delimiter = lowerName.endsWith('.tsv') ? '\t' : ',';
  const rows = parseDelimitedText(text, delimiter);
  if (rows.length === 0) return [];

  const baseName = fileName.replace(/\.[^.]+$/, '') || 'Sheet1';
  return [{ sheetName: baseName, rows }];
}

export async function parseSpreadsheetFile(
  file: File
): Promise<ParsedSpreadsheetSheet[]> {
  const buffer = await file.arrayBuffer();
  return parseSpreadsheetBuffer(buffer, file.name);
}
