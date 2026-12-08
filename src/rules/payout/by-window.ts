import type { BusinessCalendar } from "#calendars";
import { toDayNumber } from "#dates";
import { BreakType } from "#model";
import type { Txn } from "#model";
import { consume, refOf } from "../outcome.js";
import type { Outcome } from "../outcome.js";
import { clusterByWindow, nearestOutside, sortByDay, windowOf } from "../window/clusters.js";
import type { Cluster, DayEntry, Dated } from "../window/clusters.js";
import { payoutMatch } from "./payout-match.js";
import { REASONS } from "./reasons.js";
import { totalsOf } from "./totals.js";
import type { FeeOf, PayoutTotals } from "./totals.js";

/**
 * When a sale is paid out: `days` business days after its date (D+N),
 * counted on `calendar`.
 */
export interface PayoutSettlement {
  /** Calendar of whoever pays out (the PSP or acquirer). */
  readonly calendar: BusinessCalendar;

  /** Business days from the sale to the payout, e.g. `1` for D+1 or `30` for D+30. */
  readonly days: number;
}

/** What grouping by settlement window needs from the rule. */
export interface WindowContext {
  readonly rule: string;
  readonly feeOf: FeeOf;
  readonly settlement: PayoutSettlement;
  readonly toleranceDays: number;
  readonly maxGroupSize: number;
}

/** All the left transactions of one currency expected to be paid out on the same day. */
interface Batch<T> extends DayEntry {
  readonly txns: readonly Txn<T>[];
  readonly currency: string;
  readonly expected: string;
  readonly totals: PayoutTotals;
}

interface Draft<T> {
  readonly currency: string;
  readonly expected: string;
  readonly txns: Txn<T>[];
}

interface Keyed<TLeft, TRight> {
  readonly currency: string;
  readonly amount: number;
  readonly batches: Batch<TLeft>[];
  readonly credits: Dated<TRight>[];
}

interface Lonely<TLeft, TRight> {
  readonly batch: Batch<TLeft>;
  readonly sameAmount: readonly Dated<TRight>[];
}

function addTo<V>(map: Map<string, V>, key: string, create: () => V): V {
  const existing = map.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const value = create();
  map.set(key, value);
  return value;
}

function expectedDates(settlement: PayoutSettlement): (date: string) => string {
  const cache = new Map<string, string>();
  return (date) => addTo(cache, date, () => settlement.calendar.addBusinessDays(date, settlement.days));
}

function draftsOf<T>(context: WindowContext, left: readonly Txn<T>[]): Draft<T>[] {
  const expectedOf = expectedDates(context.settlement);
  const drafts = new Map<string, Draft<T>>();

  for (const txn of left) {
    const expected = expectedOf(txn.date);
    const create = () => ({ currency: txn.currency, expected, txns: [] });
    addTo(drafts, JSON.stringify([txn.currency, expected]), create).txns.push(txn);
  }

  return [...drafts.values()];
}

function rejectTooLarge(context: WindowContext, draft: Draft<unknown>, outcome: Outcome<unknown, unknown>): void {
  const reason = REASONS.groupTooLarge(draft.txns.length, draft.expected, context.maxGroupSize);
  for (const txn of draft.txns) {
    outcome.rejections.push({ rule: context.rule, txn: refOf(txn), reason });
  }
}

function batchesOf<T>(context: WindowContext, left: readonly Txn<T>[], outcome: Outcome<T, unknown>): Batch<T>[] {
  const drafts = draftsOf(context, left);
  const tooLarge = drafts.filter((draft) => draft.txns.length > context.maxGroupSize);
  for (const draft of tooLarge) {
    rejectTooLarge(context, draft, outcome);
  }

  return drafts
    .filter((draft) => draft.txns.length <= context.maxGroupSize)
    .map((draft) => ({ ...draft, day: toDayNumber(draft.expected), totals: totalsOf(draft.txns, context.feeOf) }));
}

function keyedFor<TLeft, TRight>(
  keyed: Map<string, Keyed<TLeft, TRight>>,
  currency: string,
  amount: number,
): Keyed<TLeft, TRight> {
  return addTo(keyed, `${currency}:${amount}`, () => ({ currency, amount, batches: [], credits: [] }));
}

function keyedOf<TLeft, TRight>(
  batches: readonly Batch<TLeft>[],
  credits: readonly Dated<TRight>[],
): Map<string, Keyed<TLeft, TRight>> {
  const keyed = new Map<string, Keyed<TLeft, TRight>>();

  for (const batch of batches) {
    keyedFor(keyed, batch.currency, batch.totals.net).batches.push(batch);
  }

  for (const credit of credits) {
    keyedFor(keyed, credit.txn.currency, credit.txn.amount).credits.push(credit);
  }

  return keyed;
}

function settle<TLeft, TRight>(
  context: WindowContext,
  keyed: Keyed<TLeft, TRight>,
  cluster: Cluster<Batch<TLeft>, Dated<TRight>>,
  outcome: Outcome<TLeft, TRight>,
): void {
  const left = cluster.left.flatMap((batch) => batch.txns);
  const right = cluster.right.map((credit) => credit.txn);
  const [batch, ...otherBatches] = cluster.left;
  const [credit, ...otherCredits] = cluster.right;
  consume(outcome, [...left, ...right]);

  if (batch === undefined || credit === undefined || otherBatches.length + otherCredits.length > 0) {
    const reason = REASONS.ambiguousByWindow(
      cluster.left.length,
      cluster.right.length,
      keyed.amount,
      keyed.currency,
      context.toleranceDays,
    );
    outcome.breaks.push({ type: BreakType.Ambiguous, left, right, reason });
    return;
  }

  const daysApart = Math.abs(batch.day - credit.day);
  const reason = REASONS.matchedByWindow(
    left.length,
    batch.expected,
    context.settlement.days,
    batch.totals,
    daysApart,
    context.toleranceDays,
  );
  outcome.matches.push(payoutMatch(context.rule, left, credit.txn, batch.totals, reason));
}

function rejectCredit(
  context: WindowContext,
  credit: Dated<unknown>,
  sameAmount: readonly Batch<unknown>[],
  outcome: Outcome<unknown, unknown>,
): void {
  const tolerance = context.toleranceDays;
  const miss = nearestOutside(sameAmount, credit.day, tolerance);
  const reason =
    miss === undefined
      ? REASONS.creditNotFound(tolerance)
      : REASONS.creditDateMiss(miss.entry.txns.length, miss.entry.expected, miss.distance - tolerance, tolerance);

  outcome.rejections.push({ rule: context.rule, txn: refOf(credit.txn), reason });
}

function resolveKey<TLeft, TRight>(
  context: WindowContext,
  keyed: Keyed<TLeft, TRight>,
  outcome: Outcome<TLeft, TRight>,
): Lonely<TLeft, TRight>[] {
  const batches = sortByDay(keyed.batches);
  const credits = sortByDay(keyed.credits);
  const { clusters, lonelyLeft, lonelyRight } = clusterByWindow(batches, credits, context.toleranceDays);

  for (const cluster of clusters) {
    settle(context, keyed, cluster, outcome);
  }

  for (const credit of lonelyRight) {
    rejectCredit(context, credit, batches, outcome);
  }

  return lonelyLeft.map((batch) => ({ batch, sameAmount: credits }));
}

function closestAmount<T>(credits: readonly Dated<T>[], batch: Batch<unknown>, tolerance: number): Dated<T> | undefined {
  const { start, end } = windowOf(credits, batch.day, tolerance);
  const gap = (credit: Dated<T>) => Math.abs(credit.txn.amount - batch.totals.net);

  return credits
    .slice(start, end)
    .reduce<Dated<T> | undefined>((best, credit) => (best === undefined || gap(credit) < gap(best) ? credit : best), undefined);
}

function groupReason(
  context: WindowContext,
  lonely: Lonely<unknown, unknown>,
  openCredits: readonly Dated<unknown>[],
): { readonly reason: string; readonly candidate?: Txn<unknown> } {
  const { batch, sameAmount } = lonely;
  const tolerance = context.toleranceDays;
  const count = batch.txns.length;
  const dateMiss = nearestOutside(sameAmount, batch.day, tolerance);

  if (dateMiss !== undefined) {
    const daysOutside = dateMiss.distance - tolerance;
    const candidate = dateMiss.entry.txn;
    return {
      reason: REASONS.groupDateMiss(count, batch.expected, batch.totals, candidate.date, daysOutside, tolerance),
      candidate,
    };
  }

  const closest = closestAmount(openCredits, batch, tolerance)?.txn;
  if (closest === undefined) {
    return { reason: REASONS.groupNotFound(count, batch.expected, batch.totals, tolerance) };
  }

  return {
    reason: REASONS.groupAmountMiss(count, batch.expected, batch.totals, closest.amount, closest.currency),
    candidate: closest,
  };
}

function rejectBatch(
  context: WindowContext,
  lonely: Lonely<unknown, unknown>,
  openCredits: readonly Dated<unknown>[],
  outcome: Outcome<unknown, unknown>,
): void {
  const { reason, candidate } = groupReason(context, lonely, openCredits);
  const candidateRef = candidate === undefined ? {} : { candidate: refOf(candidate) };

  for (const txn of lonely.batch.txns) {
    outcome.rejections.push({ rule: context.rule, txn: refOf(txn), ...candidateRef, reason });
  }
}

function openCreditsByCurrency<T>(credits: readonly Dated<T>[], outcome: Outcome<unknown, T>): Map<string, Dated<T>[]> {
  const open = new Map<string, Dated<T>[]>();
  const unconsumed = credits.filter((credit) => !outcome.consumed.has(credit.txn));

  for (const credit of sortByDay(unconsumed)) {
    addTo(open, credit.txn.currency, () => []).push(credit);
  }

  return open;
}

/**
 * Groups the left transactions by currency and expected payout date (their
 * date plus the settlement term), and compares each group's net total with
 * the credits on the right within `toleranceDays` of that date. Groups and
 * credits are keyed by amount and clustered like {@link AmountDateRule}
 * pairs: one group and one credit → match; more → `ambiguous`; none →
 * passed on with a rejection naming the nearest candidate. Groups larger
 * than `maxGroupSize` are passed on unchecked. Never searches subsets.
 */
export function matchByWindow<TLeft, TRight>(
  context: WindowContext,
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
  outcome: Outcome<TLeft, TRight>,
): void {
  const batches = batchesOf(context, left, outcome);
  const credits = right.map((txn) => ({ txn, day: toDayNumber(txn.date) }));
  const lonely = [...keyedOf(batches, credits).values()].flatMap((keyed) => resolveKey(context, keyed, outcome));
  const openCredits = openCreditsByCurrency(credits, outcome);

  for (const entry of lonely) {
    rejectBatch(context, entry, openCredits.get(entry.batch.currency) ?? [], outcome);
  }
}
