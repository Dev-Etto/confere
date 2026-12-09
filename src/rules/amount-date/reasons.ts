import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const EN = {
  matched: (daysApart: number, tolerance: number) =>
    `same amount and currency, ${daysApart} day(s) apart (window ±${tolerance} days)`,
  ambiguous: (leftCount: number, rightCount: number, tolerance: number) =>
    `${leftCount} transaction(s) on the left and ${rightCount} on the right share the same amount and currency ` +
    `within ±${tolerance} days; the rule never guesses which ones go together`,
  nearMiss: (date: string, daysOutside: number, tolerance: number) =>
    `same amount and currency on ${date}, but ${daysOutside} day(s) outside the ±${tolerance} day window`,
  notFound: "no transaction with the same amount and currency on the other side",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("rules.amount-date", { en: EN, "pt-BR": PT_BR, es: ES });
