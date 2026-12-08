import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";

const EN = {
  notANumber: (amount: string, where: string, type: string) => `amount ${amount}${where} is a ${type}, not a number.`,
  notFinite: (amount: number, where: string) => `amount ${amount}${where} is not a finite number.`,
  notInteger: (amount: number, where: string) => `amount ${amount}${where} is not an integer.`,
  notSafe: (amount: number, where: string) => `amount ${amount}${where} is outside the safe integer range.`,
  invalidCurrency: (currency: string, where: string) => `currency ${currency}${where} is not a valid ISO 4217 code.`,
  invalidDate: (date: string, where: string) => `date ${date}${where} is not a valid date in YYYY-MM-DD format.`,
  duplicateId: (id: string, source: string) => `txn ${id} appears more than once in source ${source}.`,
  txnWhere: (id: string) => ` (txn ${id})`,
  minorUnits: "confere works in minor units: R$ 10,50 must be 1050.",
  parseAmount:
    "Check how the amount was parsed: amounts must be integers in the currency's minor unit (e.g. cents).",
  safeRange:
    `Amounts must be between ${Number.MIN_SAFE_INTEGER} and ${Number.MAX_SAFE_INTEGER}. ` +
    "A value this large is usually a conversion bug, such as multiplying by 100 twice.",
  currency: 'Use the three-letter ISO 4217 code in uppercase, e.g. "BRL", "USD" or "EUR".',
  date: 'Use a real calendar date with no time or time zone, e.g. "2026-12-03".',
  uniqueId:
    "Each id must be unique within its source. Use a unique field (e.g. the primary key " +
    "or the statement line number), or remove the copy before reconciling.",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("validation.hints", { en: EN, "pt-BR": PT_BR });
