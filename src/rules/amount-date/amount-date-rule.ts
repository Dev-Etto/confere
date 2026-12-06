import { toDayNumber } from "../../dates/day-number.js";
import { BreakType } from "../../model/index.js";
import type { Txn } from "../../model/index.js";
import { consume, createOutcome, refOf, toRuleResult } from "../outcome.js";
import type { Outcome } from "../outcome.js";
import { Rule } from "../rule.js";
import type { RuleResult } from "../rule.js";
import { clusterByWindow, nearestOutside, sortByDay } from "./clusters.js";
import type { Cluster, Dated } from "./clusters.js";
import { REASONS } from "./reasons.js";

const DEFAULT_TOLERANCE_DAYS = 0;

/**
 * Options of the {@link AmountDateRule}.
 */
export interface AmountDateRuleOptions {
  /**
   * How many days apart the dates on each side may be, as a non-negative
   * integer. `2` accepts a bank date from two days before to two days after.
   * Default: `0` (same day only).
   */
  readonly toleranceDays?: number;
}

interface Group<TLeft, TRight> {
  readonly left: Dated<TLeft>[];
  readonly right: Dated<TRight>[];
}

/** Currencies are always three letters, so `currency:amount` never collides. */
function groupKey(txn: Txn<unknown>): string {
  return `${txn.currency}:${txn.amount}`;
}

function dated<T>(txn: Txn<T>): Dated<T> {
  return { txn, day: toDayNumber(txn.date) };
}

function txnsOf<T>(entries: readonly Dated<T>[]): Txn<T>[] {
  return entries.map((entry) => entry.txn);
}

function pairOf<TLeft, TRight>(cluster: Cluster<TLeft, TRight>) {
  const [left, ...moreLeft] = cluster.left;
  const [right, ...moreRight] = cluster.right;
  const isPair = left !== undefined && right !== undefined && moreLeft.length === 0 && moreRight.length === 0;

  return isPair ? { left, right } : undefined;
}

/**
 * Matches transactions without a shared reference: same currency, same
 * amount, and dates at most `toleranceDays` apart.
 *
 * Runs after the stronger rules, on what they left. For each
 * `currency + amount`, transactions whose date windows overlap form a
 * cluster:
 * - one transaction on each side → match;
 * - more than one on either side → every one of them becomes an `ambiguous`
 *   break (the rule never chooses);
 * - no candidate within the window → passed on to the next rule, with a
 *   rejection naming the closest same-amount transaction and how many days
 *   outside the window it is (a near miss, for `explain()`).
 *
 * Runs in O(n log n): transactions are indexed by `currency + amount` and
 * windows are found by binary search, never comparing all against all.
 *
 * @example
 * ```ts
 * const rule = new AmountDateRule({ toleranceDays: 2 });
 * ```
 */
export class AmountDateRule extends Rule {
  readonly name = "amount-date";

  readonly #toleranceDays: number;

  /** Throws a `TypeError` if `toleranceDays` is not a non-negative integer. */
  constructor(options: AmountDateRuleOptions = {}) {
    super();

    const { toleranceDays = DEFAULT_TOLERANCE_DAYS } = options;
    if (!Number.isSafeInteger(toleranceDays) || toleranceDays < 0) {
      throw new TypeError(`AmountDateRule: "toleranceDays" must be a non-negative integer, got ${String(toleranceDays)}.`);
    }

    this.#toleranceDays = toleranceDays;
  }

  /** How many days apart the dates on each side may be. */
  get toleranceDays(): number {
    return this.#toleranceDays;
  }

  /** Matches the transactions by `currency + amount` within the date window. */
  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const outcome = createOutcome<TLeft, TRight>();

    for (const group of groupByAmount(left, right).values()) {
      this.#resolve(group, outcome);
    }

    return toRuleResult(outcome, left, right);
  }

  #resolve<TLeft, TRight>(group: Group<TLeft, TRight>, outcome: Outcome<TLeft, TRight>): void {
    const left = sortByDay(group.left);
    const right = sortByDay(group.right);
    const { clusters, lonelyLeft, lonelyRight } = clusterByWindow(left, right, this.#toleranceDays);

    for (const cluster of clusters) {
      this.#settle(cluster, outcome);
    }

    for (const entry of lonelyLeft) {
      this.#reject(entry, right, outcome);
    }

    for (const entry of lonelyRight) {
      this.#reject(entry, left, outcome);
    }
  }

  #settle<TLeft, TRight>(cluster: Cluster<TLeft, TRight>, outcome: Outcome<TLeft, TRight>): void {
    const left = txnsOf(cluster.left);
    const right = txnsOf(cluster.right);
    const pair = pairOf(cluster);

    consume(outcome, [...left, ...right]);

    if (pair === undefined) {
      outcome.breaks.push({
        type: BreakType.Ambiguous,
        left,
        right,
        reason: REASONS.ambiguous(left.length, right.length, this.#toleranceDays),
      });
      return;
    }

    outcome.matches.push({
      left,
      right,
      rule: this.name,
      reason: REASONS.matched(Math.abs(pair.left.day - pair.right.day), this.#toleranceDays),
    });
  }

  #reject(entry: Dated<unknown>, otherSide: readonly Dated<unknown>[], outcome: Outcome<unknown, unknown>): void {
    const txn = refOf(entry.txn);
    const miss = nearestOutside(otherSide, entry.day, this.#toleranceDays);

    if (miss === undefined) {
      outcome.rejections.push({ rule: this.name, txn, reason: REASONS.notFound });
      return;
    }

    outcome.rejections.push({
      rule: this.name,
      txn,
      candidate: refOf(miss.entry.txn),
      reason: REASONS.nearMiss(miss.entry.txn.date, miss.distance - this.#toleranceDays, this.#toleranceDays),
    });
  }
}

function groupByAmount<TLeft, TRight>(
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): Map<string, Group<TLeft, TRight>> {
  const groups = new Map<string, Group<TLeft, TRight>>();

  for (const txn of left) {
    groupFor(groups, txn).left.push(dated(txn));
  }

  for (const txn of right) {
    groupFor(groups, txn).right.push(dated(txn));
  }

  return groups;
}

function groupFor<TLeft, TRight>(groups: Map<string, Group<TLeft, TRight>>, txn: Txn<unknown>): Group<TLeft, TRight> {
  const key = groupKey(txn);
  const existing = groups.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const group: Group<TLeft, TRight> = { left: [], right: [] };
  groups.set(key, group);
  return group;
}
