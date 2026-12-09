import { formattingLocaleOf, getLocale, messageLocaleOf } from "#i18n";
import type { Locale } from "#i18n";
import type { Break, BreakType, Match, Report, Txn } from "#model";
import { formatMoney } from "#money";
import type { OutputOptions } from "./options.js";
import { TEXTS } from "./texts.js";

/** The `type` of a matched transaction in the CSV, next to the break types. */
export const MATCHED = "matched";

/** One transaction of a break, flattened for a table. */
export interface BreakRow {
  readonly type: BreakType;
  readonly txn: Txn<unknown>;
  readonly amount: string;
  readonly reason: string;
  readonly expectedSettlement?: string;
}

/** One transaction of a match, flattened for a table, with the rule that matched it. */
export interface MatchRow {
  readonly type: typeof MATCHED;
  readonly txn: Txn<unknown>;
  readonly amount: string;
  readonly reason: string;
  readonly rule: string;
}

const SEPARATOR = " · ";

/** Throws a `TypeError` for a locale that is not a non-empty string, and returns it. */
export function localeOf(options: OutputOptions): string {
  const { locale = formattingLocaleOf(getLocale()) } = options;
  if (typeof locale !== "string" || locale === "") {
    throw new TypeError(TEXTS.invalidLocale(locale));
  }

  return locale;
}

/** The language of the labels: the one asked for, else the one of the formatting locale. */
export function languageOf(options: OutputOptions, locale: string): Locale {
  return options.language ?? messageLocaleOf(locale);
}

function rowsOfBreak(item: Break<unknown, unknown>, locale: string): BreakRow[] {
  return [...item.left, ...item.right].map((txn) => ({
    type: item.type,
    txn,
    amount: formatMoney(txn.amount, txn.currency, locale),
    reason: item.reason,
    ...(item.expectedSettlement === undefined ? {} : { expectedSettlement: item.expectedSettlement }),
  }));
}

function rowsOfMatch(match: Match<unknown, unknown>, locale: string): MatchRow[] {
  return [...match.left, ...match.right].map((txn) => ({
    type: MATCHED,
    txn,
    amount: formatMoney(txn.amount, txn.currency, locale),
    reason: match.reason,
    rule: match.rule,
  }));
}

/** One row per transaction of every match, in the order of the report. */
export function matchRows(report: Report<unknown, unknown>, locale: string): MatchRow[] {
  return report.matches.flatMap((match) => rowsOfMatch(match, locale));
}

/** One row per transaction of every break, in the order of the report. */
export function breakRows(report: Report<unknown, unknown>, locale: string): BreakRow[] {
  return report.breaks.flatMap((item) => rowsOfBreak(item, locale));
}

/** The unexplained amounts per currency, e.g. `"R$ 200,00 · US$ 10,00"`, or `undefined` when there are none. */
export function unexplainedAmounts(report: Report<unknown, unknown>, locale: string): string | undefined {
  const amounts = Object.entries(report.summary.unexplained).map(([currency, amount]) =>
    formatMoney(amount, currency, locale),
  );
  return amounts.length === 0 ? undefined : amounts.join(SEPARATOR);
}

/** `"12 matched · 3 breaks · unexplained: $200.00"`. */
export function summaryLine(report: Report<unknown, unknown>, locale: string): string {
  const { matches, breaks } = report.summary;
  const amounts = unexplainedAmounts(report, locale);
  const unexplained = amounts === undefined ? TEXTS.allExplained : TEXTS.unexplained(amounts);
  return [TEXTS.matched(matches), TEXTS.breaks(breaks), unexplained].join(SEPARATOR);
}
