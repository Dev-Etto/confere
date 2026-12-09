import { messageLocaleOf, withLocale } from "#i18n";
import type { Report } from "#model";
import type { CsvInclude, CsvOutputOptions } from "./options.js";
import { breakRows, localeOf, matchRows } from "./rows.js";
import type { BreakRow, MatchRow } from "./rows.js";
import { TEXTS } from "./texts.js";

const DEFAULT_DELIMITER = ",";
const QUOTE = '"';
const LINE_BREAK = "\r\n";
const FORMULA_START = /^[=+\-@\t\r]/;
const FORMULA_GUARD = "'";
const ONE_CHARACTER = 1;
const FORBIDDEN_DELIMITERS: ReadonlySet<string> = new Set([QUOTE, "\r", "\n"]);
const INCLUDES: ReadonlySet<unknown> = new Set<CsvInclude>(["breaks", "all"]);
const ALL: CsvInclude = "all";

function assertDelimiter(delimiter: unknown): asserts delimiter is string {
  if (typeof delimiter !== "string" || delimiter.length !== ONE_CHARACTER || FORBIDDEN_DELIMITERS.has(delimiter)) {
    throw new TypeError(TEXTS.invalidDelimiter(delimiter));
  }
}

/** Text that a spreadsheet would run as a formula (`=`, `+`, `-`, `@`) gets a leading `'`. */
function guarded(text: string): string {
  return FORMULA_START.test(text) ? `${FORMULA_GUARD}${text}` : text;
}

function quoted(cell: string, delimiter: string): string {
  const needsQuotes = cell.includes(delimiter) || cell.includes(QUOTE) || cell.includes("\n") || cell.includes("\r");
  return needsQuotes ? `${QUOTE}${cell.replaceAll(QUOTE, QUOTE + QUOTE)}${QUOTE}` : cell;
}

function cellsOf(row: BreakRow | MatchRow): string[] {
  const { txn } = row;
  const { expectedSettlement = "" } = row as Partial<BreakRow>;
  const { rule = "" } = row as Partial<MatchRow>;
  return [
    row.type,
    guarded(txn.source),
    guarded(txn.id),
    txn.date,
    txn.currency,
    row.amount,
    String(txn.amount),
    guarded(txn.reference ?? ""),
    guarded(txn.counterparty ?? ""),
    expectedSettlement,
    guarded(row.reason),
    rule,
  ];
}

/**
 * Renders the breaks of a report as CSV for a spreadsheet: one line per
 * transaction of each break, with the amount formatted by `formatMoney` and
 * in minor units. With `include: "all"`, the matched transactions follow,
 * for an audit. Lines end with CRLF (RFC 4180), and text that a spreadsheet
 * would run as a formula is prefixed with `'`.
 *
 * Columns, the same with or without matches: `type`, `source`, `id`, `date`,
 * `currency`, `amount`, `amount_minor`, `reference`, `counterparty`,
 * `expected_settlement`, `reason`, `rule` (only for matches).
 *
 * @param report - The report of a reconciliation.
 * @param options - The locale of the amounts (default `"en-US"`), the delimiter (default `","`) and what to include (default `"breaks"`).
 * @returns The CSV, with a header line and a line break at the end.
 * @throws TypeError if the locale, the delimiter or `include` is invalid.
 *
 * @example
 * ```ts
 * writeFileSync("divergencias.csv", toCSV(report, { locale: "pt-BR", delimiter: ";" }));
 * writeFileSync("auditoria.csv", toCSV(report, { include: "all" }));
 * ```
 */
export function toCSV(report: Report<unknown, unknown>, options: CsvOutputOptions = {}): string {
  const { delimiter = DEFAULT_DELIMITER, include = "breaks" } = options;
  assertDelimiter(delimiter);
  if (!INCLUDES.has(include)) {
    throw new TypeError(TEXTS.invalidInclude(include));
  }

  const locale = localeOf(options);
  return withLocale(messageLocaleOf(locale), () => renderCsv(report, locale, delimiter, include));
}

function renderCsv(report: Report<unknown, unknown>, locale: string, delimiter: string, include: CsvInclude): string {
  const rows = [...breakRows(report, locale), ...(include === ALL ? matchRows(report, locale) : [])];
  const lines = [TEXTS.csvColumns, ...rows.map(cellsOf)].map((cells) =>
    cells.map((cell) => quoted(cell, delimiter)).join(delimiter),
  );
  return `${lines.join(LINE_BREAK)}${LINE_BREAK}`;
}
