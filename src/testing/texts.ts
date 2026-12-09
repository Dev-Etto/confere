import { translated } from "#i18n";
import { PT_BR } from "./texts.pt-br.js";
import { ES } from "./texts.es.js";

const BLANK_LINE = "\n\n";

const withDetails = (headline: string, details: string) => `${headline}${BLANK_LINE}${details}`;
const counterpartOf = (counterpart: string | undefined) => (counterpart === undefined ? "" : ` with ${counterpart}`);

const EN = {
  notAReport: (matcher: string, received: string) =>
    `${matcher}: expected a Report returned by confere() or Reconciler.run, got ${received}.`,
  notInReport: (txn: string) => `${txn} is not in the report.`,
  noBreaks: (count: number, table: string) =>
    withDetails(`expected the report to have no breaks, but it has ${count}:`, table),
  someBreaks: (table: string) => withDetails("expected the report to have breaks, but it has none:", table),
  breakOfType: (type: string, table: string) =>
    withDetails(`expected the report to have a break of type ${type}, but it has none:`, table),
  noBreakOfType: (type: string, table: string) =>
    withDetails(`expected the report not to have a break of type ${type}, but it has:`, table),
  breakOfTxn: (type: string, txn: string, explanation: string) =>
    withDetails(`expected ${txn} to be in a break of type ${type}, but it is not:`, explanation),
  noBreakOfTxn: (type: string, txn: string, explanation: string) =>
    withDetails(`expected ${txn} not to be in a break of type ${type}, but it is:`, explanation),
  matched: (txn: string, counterpart: string | undefined, explanation: string) =>
    withDetails(`expected ${txn} to have matched${counterpartOf(counterpart)}, but it did not:`, explanation),
  notMatched: (txn: string, counterpart: string | undefined, explanation: string) =>
    withDetails(`expected ${txn} not to have matched${counterpartOf(counterpart)}, but it did:`, explanation),
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("testing.texts", { en: EN, "pt-BR": PT_BR, es: ES });
