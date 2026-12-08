import { messageLocaleOf, withLocale } from "#i18n";
import type { Report } from "#model";
import type { OutputOptions } from "./options.js";
import { breakRows, localeOf, summaryLine } from "./rows.js";
import type { BreakRow } from "./rows.js";
import { TEXTS } from "./texts.js";

const COLUMN_GAP = "  ";
const RULE = "─";
const AMOUNT_COLUMN = 4;
const LINE_BREAKS = /\r\n|\r|\n/g;
const SPACE = " ";

type Cells = readonly string[];

function headerOf(): Cells {
  const { type, source, id, date, amount, reason } = TEXTS.columns;
  return [type, source, id, date, amount, reason];
}

function cellsOf(row: BreakRow): Cells {
  return [row.type, row.txn.source, row.txn.id, row.txn.date, row.amount, row.reason].map((cell) =>
    cell.replace(LINE_BREAKS, SPACE),
  );
}

function widthsOf(lines: readonly Cells[]): number[] {
  return lines.reduce<number[]>(
    (widths, cells) => widths.map((width, column) => Math.max(width, (cells[column] as string).length)),
    (lines[0] as Cells).map(() => 0),
  );
}

/** Pads every cell but the last to its column's width; amounts align to the right. */
function lineOf(cells: Cells, widths: readonly number[]): string {
  const last = cells.length - 1;
  return cells
    .map((cell, column) => {
      if (column === last) {
        return cell;
      }

      const width = widths[column] as number;
      return column === AMOUNT_COLUMN ? cell.padStart(width) : cell.padEnd(width);
    })
    .join(COLUMN_GAP);
}

/**
 * Renders a report as plain text for the terminal: a summary line and a table
 * with one line per transaction of each break. Amounts are formatted with
 * `formatMoney` and aligned to the right.
 *
 * @param report - The report of a reconciliation.
 * @param options - The locale of the amounts. Default: `"en-US"`.
 * @returns The text, ending without a line break.
 * @throws TypeError if the locale is invalid.
 *
 * @example
 * ```ts
 * console.log(toTable(report));
 * // 1 matched · 1 break · unexplained: R$100.00
 * //
 * // Type              Source  ID       Date        Amount   Reason
 * // ────────────────  ──────  ───────  ──────────  ───────  ──────
 * // missing_external  ledger  pay_123  2026-12-03  R$100.00  no rule found this transaction on the external (right) side
 * ```
 */
export function toTable(report: Report<unknown, unknown>, options: OutputOptions = {}): string {
  const locale = localeOf(options);
  return withLocale(messageLocaleOf(locale), () => renderTable(report, locale));
}

function renderTable(report: Report<unknown, unknown>, locale: string): string {
  const summary = summaryLine(report, locale);
  const rows = breakRows(report, locale).map(cellsOf);
  if (rows.length === 0) {
    return `${summary}\n\n${TEXTS.noBreaks}`;
  }

  const header = headerOf();
  const widths = widthsOf([header, ...rows]);
  const rule = widths.map((width) => RULE.repeat(width));
  const lines = [header, rule, ...rows].map((cells) => lineOf(cells, widths).trimEnd());

  return [summary, "", ...lines].join("\n");
}
