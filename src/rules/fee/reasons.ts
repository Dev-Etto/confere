import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const EN = {
  matched: (fee: number, daysApart: number, tolerance: number) =>
    `amount minus a fee of ${fee} (minor units) matches, ${daysApart} day(s) apart (window ±${tolerance} days)`,
  ambiguous: (leftCount: number, rightCount: number, tolerance: number) =>
    `${leftCount} transaction(s) on the left and ${rightCount} on the right match after the fee ` +
    `within ±${tolerance} days; the rule never guesses which ones go together`,
  nearMiss: (date: string, daysOutside: number, tolerance: number) =>
    `amount after the fee matches on ${date}, but ${daysOutside} day(s) outside the ±${tolerance} day window`,
  notFound: "no transaction on the other side with the amount after the fee",
  notFoundSameReference: "no transaction on the other side with the same reference and the amount after the fee",
  difference: "fee",
  invalidPercent: (percent: unknown) =>
    `FeeRule: "percent" must be a number from 0 to 100 with at most six decimals (3.99 is 3.99%), got ${String(percent)}.`,
  invalidFixed: (fixed: unknown) =>
    `FeeRule: "fixed" must be a non-negative integer in minor units (R$ 0,50 is 50), got ${String(fixed)}.`,
  noFee: 'FeeRule: give a "percent", a "fixed" fee or both; with no fee, use AmountDateRule.',
  invalidRounding: (rounding: unknown) =>
    `FeeRule: "rounding" must be one of "half-up", "half-even", "down" or "up", got ${String(rounding)}.`,
  invalidFeeAmount: (amount: unknown) =>
    `FeeRule.feeOf: the amount must be a non-negative integer in minor units, got ${String(amount)}.`,
  invalidSameReference: (value: unknown) => `FeeRule: "sameReference" must be a boolean, got ${typeof value}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("rules.fee", { en: EN, "pt-BR": PT_BR, es: ES });
