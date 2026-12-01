import type { SQLiteDatabase } from 'expo-sqlite';

import {
  getCsvExportRows,
  type CsvExportQuery,
  type ExportTransactionRow,
} from '@/db/repositories/export';
import type { TransactionKind } from '@/db/repositories/transactions';
import {
  addUtf8Bom,
  buildCsv,
  formatCategoryPath,
  formatCsvAmount,
  MACHINE_CSV_HEADERS,
  type CsvHeaderLabels,
} from '@/domain/csv';
import type { DatePeriod } from '@/domain/periods';

/**
 * CSV export use case (plan §5.13 / phase 8.4).
 *
 * One row per entry, oldest day first. The inclusive date range is required;
 * kind, category (including its subcategories), and inclusive amount bounds are
 * optional. Text/tag filters arrive with the milestone 6 filter service, which
 * can extend `CsvExportOptions` without changing the CSV format. File writing
 * and sharing are 8.5.
 */

export type { CsvHeaderLabels };

export interface CsvExportOptions {
  period: DatePeriod;
  kind?: TransactionKind;
  /** Parent or child category; a parent also matches its subcategories. */
  categoryId?: number;
  minAmountMinor?: number;
  maxAmountMinor?: number;
  /**
   * Localized labels from the UI. Omitted for the stable machine-readable
   * header set, which is safe for a future re-import.
   */
  headers?: CsvHeaderLabels;
}

export interface CsvExportResult {
  /** UTF-8 text including the BOM, ready to write as a `.csv` file. */
  csv: string;
  rowCount: number;
}

function toCsvRow(row: ExportTransactionRow): string[] {
  return [
    row.date,
    row.kind,
    formatCsvAmount(row.amountMinor),
    row.description,
    formatCategoryPath(row.parentName, row.categoryName),
    row.tags ?? '',
    row.note ?? '',
  ];
}

export async function exportTransactionsCsv(
  db: SQLiteDatabase,
  options: CsvExportOptions,
): Promise<CsvExportResult> {
  const query: CsvExportQuery = options;
  const rows = await getCsvExportRows(db, query);
  const headers = options.headers ?? MACHINE_CSV_HEADERS;

  const csv = addUtf8Bom(
    buildCsv(
      [
        headers.date,
        headers.kind,
        headers.amount,
        headers.description,
        headers.category,
        headers.tags,
        headers.note,
      ],
      rows.map(toCsvRow),
    ),
  );

  return { csv, rowCount: rows.length };
}
