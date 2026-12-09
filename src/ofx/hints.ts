import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const EN = {
  invalidEncoding: (encoding: unknown) =>
    `parseOfx: encoding must be "utf-8" or "latin1", got ${JSON.stringify(encoding)}.`,
  invalidReference: "fromOfx: id and reference must be functions, e.g. reference: (transaction) => transaction.referenceNumber.",
  noStatement: "the file has no bank (STMTRS) or credit card (CCSTMTRS) statement.",
  noStatementHint: "Check that the file is an OFX statement export, and not an empty or HTML error page.",
  missingField: (line: number, aggregate: string, field: string) => `line ${line}: ${aggregate} has no ${field}.`,
  missingFieldHint: "The bank's file is incomplete. Export it again, or report it to the bank.",
  invalidDate: (line: number, field: string, value: string) =>
    `line ${line}: ${field} ${JSON.stringify(value)} is not a date in YYYYMMDD format.`,
  invalidDateHint: "OFX dates start with YYYYMMDD, e.g. 20261201 or 20261201120000[-3:BRT].",
  invalidAmount: (line: number, field: string, value: string) =>
    `line ${line}: ${field} ${JSON.stringify(value)} is not an amount.`,
  atLine: (line: number, detail: string) => `line ${line}: ${detail}`,
  invalidAmountHint: "OFX amounts are decimals with a point or a comma and no thousands separator, e.g. -12.90.",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("ofx.hints", { en: EN, "pt-BR": PT_BR, es: ES });
