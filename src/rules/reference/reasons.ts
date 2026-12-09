import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const EN = {
  matched: (reference: string) => `same reference ${JSON.stringify(reference)} and same amount`,
  amountMismatch: (reference: string, leftAmount: number, rightAmount: number, currency: string) =>
    `same reference ${JSON.stringify(reference)}, but amounts differ: ${leftAmount} vs ${rightAmount} ${currency} (minor units)`,
  ambiguous: (reference: string, leftCount: number, rightCount: number) =>
    `reference ${JSON.stringify(reference)} appears ${leftCount}× on the left and ${rightCount}× on the right; ` +
    "the rule never guesses which ones go together",
  notFound: (reference: string) => `reference ${JSON.stringify(reference)} not found on the other side`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("rules.reference", { en: EN, "pt-BR": PT_BR, es: ES });
