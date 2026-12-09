import { translated } from "#i18n";
import { PT_BR } from "./texts.pt-br.js";
import { ES } from "./texts.es.js";

const EN = {
  columns: {
    type: "Type",
    source: "Source",
    id: "ID",
    date: "Date",
    amount: "Amount",
    reason: "Reason",
  },
  csvColumns: [
    "type",
    "source",
    "id",
    "date",
    "currency",
    "amount",
    "amount_minor",
    "reference",
    "counterparty",
    "expected_settlement",
    "reason",
    "rule",
  ],
  title: "Reconciliation",
  breaksTitle: "Breaks",
  matched: (count: number) => `${count} matched`,
  breaks: (count: number) => `${count} break${count === 1 ? "" : "s"}`,
  unexplained: (amounts: string) => `unexplained: ${amounts}`,
  allExplained: "everything explained",
  nothingUnexplained: "none",
  noBreaks: "No breaks: every transaction matched.",
  summaryHeader: ["", "Count"],
  matchesRow: "Matched",
  breaksRow: "Breaks",
  unexplainedRow: "Unexplained",
  invalidLocale: (locale: unknown) => `report outputs: locale must be a non-empty string, got ${JSON.stringify(locale)}.`,
  invalidInclude: (include: unknown) => `toCSV: include must be "breaks" or "all", got ${JSON.stringify(include)}.`,
  invalidDelimiter: (delimiter: unknown) =>
    `toCSV: delimiter must be one character other than a quote or a line break, got ${JSON.stringify(delimiter)}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("output.texts", { en: EN, "pt-BR": PT_BR, es: ES });
