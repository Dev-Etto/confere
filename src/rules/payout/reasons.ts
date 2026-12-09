import type { PayoutTotals } from "./totals.js";
import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const sumOf = (totals: PayoutTotals) =>
  totals.fees === 0 ? `${totals.net}` : `${totals.gross} minus fees of ${totals.fees} = ${totals.net}`;

const payoutOf = (payoutId: string) => `payout ${JSON.stringify(payoutId)}`;

const groupOf = (count: number, expected: string, totals: PayoutTotals) =>
  `the ${count} transaction(s) expected on ${expected} add up to ${sumOf(totals)} (minor units)`;

const EN = {
  matchedById: (payoutId: string, count: number, totals: PayoutTotals) =>
    `${payoutOf(payoutId)}: ${count} transaction(s) add up to ${sumOf(totals)} (minor units), the amount of the credit`,
  mismatchById: (payoutId: string, count: number, totals: PayoutTotals, credit: number, currency: string) =>
    `${payoutOf(payoutId)}: ${count} transaction(s) add up to ${sumOf(totals)}, but the credit is ` +
    `${credit} ${currency} (minor units), a difference of ${totals.net - credit}`,
  ambiguousById: (payoutId: string, leftCount: number, rightCount: number) =>
    `${payoutOf(payoutId)} has ${leftCount} transaction(s) on the left and ${rightCount} credits on the right; ` +
    "the rule never guesses which credit pays which transactions",
  notFoundById: (payoutId: string) => `${payoutOf(payoutId)} not found on the other side`,
  matchedByWindow: (
    count: number,
    expected: string,
    days: number,
    totals: PayoutTotals,
    daysApart: number,
    tolerance: number,
  ) =>
    `${count} transaction(s) expected on ${expected} (D+${days}) add up to ${sumOf(totals)} (minor units), ` +
    `the amount of the credit, ${daysApart} day(s) apart (window ±${tolerance} days)`,
  ambiguousByWindow: (groupCount: number, creditCount: number, amount: number, currency: string, tolerance: number) =>
    `${groupCount} group(s) of transactions and ${creditCount} credit(s) close the same sum of ${amount} ${currency} ` +
    `(minor units) within ±${tolerance} days; the rule never guesses which ones go together`,
  groupTooLarge: (count: number, expected: string, maxGroupSize: number) =>
    `the ${count} transactions expected on ${expected} are more than maxGroupSize (${maxGroupSize}), ` +
    "so their sum was not checked",
  groupDateMiss: (
    count: number,
    expected: string,
    totals: PayoutTotals,
    date: string,
    daysOutside: number,
    tolerance: number,
  ) =>
    `${groupOf(count, expected, totals)}; a credit of that amount is on ${date}, ` +
    `${daysOutside} day(s) outside the ±${tolerance} day window`,
  groupAmountMiss: (count: number, expected: string, totals: PayoutTotals, credit: number, currency: string) =>
    `${groupOf(count, expected, totals)}, but the closest credit is ${credit} ${currency}, ` +
    `a difference of ${totals.net - credit}`,
  groupNotFound: (count: number, expected: string, totals: PayoutTotals, tolerance: number) =>
    `${groupOf(count, expected, totals)}, and no credit within ±${tolerance} days has that amount`,
  creditDateMiss: (count: number, expected: string, daysOutside: number, tolerance: number) =>
    `${count} transaction(s) expected on ${expected} add up to this amount, ` +
    `but ${daysOutside} day(s) outside the ±${tolerance} day window`,
  creditNotFound: (tolerance: number) =>
    `no group of transactions expected within ±${tolerance} days adds up to this amount`,
  difference: "fees",
  noGrouping: 'PayoutRule: give a "payoutId", a "settlement" or both.',
  invalidPayoutId:
    'PayoutRule: "payoutId" must be a function that returns the payout id of a transaction, ' +
    "or { left, right } with one such function for each side.",
  invalidSettlement:
    'PayoutRule: "settlement" must be { calendar, days }: a BusinessCalendar (e.g. calendars.br()) ' +
    "and a non-negative integer of business days (1 for D+1).",
  invalidMaxGroupSize: (value: unknown) => `PayoutRule: "maxGroupSize" must be a positive integer, got ${String(value)}.`,
  invalidFee: (value: unknown) =>
    `PayoutRule: "fee" must be a FeeRule or { percent, fixed, rounding }, got ${value === null ? "null" : typeof value}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("rules.payout", { en: EN, "pt-BR": PT_BR, es: ES });
