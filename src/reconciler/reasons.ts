import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const EN = {
  missingExternal: "no rule found this transaction on the external (right) side",
  missingInternal: "no rule found this transaction on the internal (left) side",
  overdue: (expected: string, days: number, asOf: string) =>
    `no rule found this transaction on the external (right) side; it should have settled by ${expected} ` +
    `(D+${days}), on or before the reference date ${asOf}`,
  pendingSettlement: (expected: string, days: number, asOf: string) =>
    `not on the external (right) side yet, but still within the settlement term: expected by ${expected} ` +
    `(D+${days}), after the reference date ${asOf}`,
  invalidRules: 'Reconciler: "rules" must be a non-empty array of Rule instances.',
  invalidSettlement:
    'Reconciler: "settlement" must be { calendar, days }, with a BusinessCalendar (e.g. calendars.br()) ' +
    "and a non-negative integer of business days.",
  invalidAsOf: (asOf: string) =>
    `Reconciler.run: "asOf" must be a date in YYYY-MM-DD format, got ${asOf}. ` +
    "With settlement, pass the last day the external data covers, e.g. run(left, right, { asOf: \"2026-12-07\" }).",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("reconciler.reasons", { en: EN, "pt-BR": PT_BR, es: ES });
