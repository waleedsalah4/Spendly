import { MINOR_UNITS_PER_POUND } from './money';

/**
 * CSV serialisation (plan §5.13 / phase 8.4). Pure functions only: the service
 * supplies rows, and the 8.5 UI supplies localized headers if it wants a
 * human-facing export. The default headers are the stable machine-readable set
 * the plan allows for re-import.
 */

export const UTF8_BOM = '\uFEFF';
export const CSV_LINE_ENDING = '\r\n';

export interface CsvHeaderLabels {
  date: string;
  kind: string;
  amount: string;
  description: string;
  category: string;
  tags: string;
  note: string;
}

/** Stable, machine-readable headers; safe for a future re-import. */
export const MACHINE_CSV_HEADERS: CsvHeaderLabels = {
  date: 'date',
  kind: 'kind',
  amount: 'amount',
  description: 'description',
  category: 'category',
  tags: 'tags',
  note: 'note',
};

/** Quote a field only when CSV syntax requires it, doubling embedded quotes. */
export function escapeCsvValue(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/** Build a CSV document with CRLF line endings and a trailing newline. */
export function buildCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsvValue).join(','));
  return `${lines.join(CSV_LINE_ENDING)}${CSV_LINE_ENDING}`;
}

/** Excel and most spreadsheet apps need the BOM to detect UTF-8 for Arabic. */
export function addUtf8Bom(csv: string): string {
  return `${UTF8_BOM}${csv}`;
}

/**
 * Always Western digits, dot decimal separator, no grouping, two decimals —
 * independent of the display language and digit-style setting.
 */
export function formatCsvAmount(amountMinor: number): string {
  const sign = amountMinor < 0 ? '-' : '';
  const absolute = Math.abs(Math.trunc(amountMinor));
  const whole = Math.floor(absolute / MINOR_UNITS_PER_POUND);
  const fraction = (absolute % MINOR_UNITS_PER_POUND).toString().padStart(2, '0');
  return `${sign}${whole}.${fraction}`;
}

/** "Parent > Child" for a subcategory, the name alone for a parent. */
export function formatCategoryPath(parentName: string | null, categoryName: string | null): string {
  if (parentName && categoryName) return `${parentName} > ${categoryName}`;
  return categoryName ?? '';
}
