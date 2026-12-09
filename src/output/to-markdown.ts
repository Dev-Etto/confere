import { withLocale } from "#i18n";
import { BreakType } from "#model";
import type { Report } from "#model";
import type { OutputOptions } from "./options.js";
import { breakRows, languageOf, localeOf, unexplainedAmounts } from "./rows.js";
import type { BreakRow } from "./rows.js";
import { TEXTS } from "./texts.js";

const PIPE = /\|/g;
const LINE_BREAKS = /\r\n|\r|\n/g;
const ESCAPED_PIPE = "\\|";
const BACKSLASH = /\\/g;
const ESCAPED_BACKSLASH = "\\\\";
const SPACE = " ";
const RIGHT_ALIGNED = "---:";
const LEFT_ALIGNED = "---";

function escaped(cell: string): string {
  return cell.replace(BACKSLASH, ESCAPED_BACKSLASH).replace(PIPE, ESCAPED_PIPE).replace(LINE_BREAKS, SPACE);
}

function tableOf(header: readonly string[], alignments: readonly string[], rows: readonly (readonly string[])[]): string[] {
  const line = (cells: readonly string[]) => `| ${cells.map(escaped).join(" | ")} |`;
  return [line(header), `| ${alignments.join(" | ")} |`, ...rows.map(line)];
}

function summaryTable(report: Report<unknown, unknown>): string[] {
  const { matches, breaks, breaksByType } = report.summary;
  const byType = Object.values(BreakType)
    .filter((type) => breaksByType[type] > 0)
    .map((type) => [`${TEXTS.breaksRow}: \`${type}\``, String(breaksByType[type])]);

  return tableOf(
    TEXTS.summaryHeader,
    [LEFT_ALIGNED, RIGHT_ALIGNED],
    [[TEXTS.matchesRow, String(matches)], [TEXTS.breaksRow, String(breaks)], ...byType],
  );
}

function cellsOf(row: BreakRow): string[] {
  return [`\`${row.type}\``, row.txn.source, row.txn.id, row.txn.date, row.amount, row.reason];
}

function breaksSection(rows: readonly BreakRow[]): string[] {
  if (rows.length === 0) {
    return [TEXTS.noBreaks];
  }

  const { type, source, id, date, amount, reason } = TEXTS.columns;
  const alignments = [LEFT_ALIGNED, LEFT_ALIGNED, LEFT_ALIGNED, LEFT_ALIGNED, RIGHT_ALIGNED, LEFT_ALIGNED];
  return tableOf([type, source, id, date, amount, reason], alignments, rows.map(cellsOf));
}

/**
 * Renders a report as Markdown for a pull request, Slack or an e-mail: a
 * summary table with the counts per break type, the unexplained amounts, and
 * a table of the breaks. Amounts are formatted with `formatMoney`, and pipes
 * and line breaks inside cells are escaped.
 *
 * @param report - The report of a reconciliation.
 * @param options - The locale of the amounts. Default: `"en-US"`.
 * @returns The Markdown, ending with a line break.
 * @throws TypeError if the locale is invalid.
 *
 * @example
 * ```ts
 * await postComment(toMarkdown(report, { locale: "pt-BR" }));
 * ```
 */
export function toMarkdown(report: Report<unknown, unknown>, options: OutputOptions = {}): string {
  const locale = localeOf(options);
  return withLocale(languageOf(options, locale), () => renderMarkdown(report, locale));
}

function renderMarkdown(report: Report<unknown, unknown>, locale: string): string {
  const sections = [
    [`## ${TEXTS.title}`],
    summaryTable(report),
    [`**${TEXTS.unexplainedRow}:** ${unexplainedAmounts(report, locale) ?? TEXTS.nothingUnexplained}`],
    [`### ${TEXTS.breaksTitle}`],
    breaksSection(breakRows(report, locale)),
  ];

  return `${sections.map((lines) => lines.join("\n")).join("\n\n")}\n`;
}
