import type { Txn } from "#model";
import { Rule } from "../rule.js";
import type { RuleResult } from "../rule.js";
import { assertToleranceDays } from "../window/tolerance.js";
import { matchInWindows } from "../window/window-match.js";
import type { WindowStrategy } from "../window/window-match.js";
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

/** Currencies are always three letters, so `currency:amount` never collides. */
function amountKey(txn: Txn<unknown>): string {
  return `${txn.currency}:${txn.amount}`;
}

function amountDateStrategy(name: string, toleranceDays: number): WindowStrategy {
  return {
    name,
    toleranceDays,
    leftKey: amountKey,
    rightKey: amountKey,
    matched: (_left, _right, daysApart) => ({ reason: REASONS.matched(daysApart, toleranceDays) }),
    ambiguous: (leftCount, rightCount) => REASONS.ambiguous(leftCount, rightCount, toleranceDays),
    nearMiss: (candidate, daysOutside) => REASONS.nearMiss(candidate.date, daysOutside, toleranceDays),
    notFound: () => REASONS.notFound,
  };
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
  /** `"amount-date"`, recorded in matches, breaks and rejections. */
  readonly name = "amount-date";

  readonly #toleranceDays: number;
  readonly #strategy: WindowStrategy;

  /** Throws a `TypeError` if `toleranceDays` is not a non-negative integer. */
  constructor(options: AmountDateRuleOptions = {}) {
    super();

    const { toleranceDays = DEFAULT_TOLERANCE_DAYS } = options;
    assertToleranceDays("AmountDateRule", toleranceDays);

    this.#toleranceDays = toleranceDays;
    this.#strategy = amountDateStrategy(this.name, toleranceDays);
  }

  /** How many days apart the dates on each side may be. */
  get toleranceDays(): number {
    return this.#toleranceDays;
  }

  /**
   * Matches the transactions by `currency + amount` within the date window.
   *
   * @param left - Remaining transactions from the left (internal) side.
   * @param right - Remaining transactions from the right (external) side.
   * @returns The matches, breaks and rejections, and what is left for the next rule.
   */
  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    return matchInWindows(this.#strategy, left, right);
  }
}
