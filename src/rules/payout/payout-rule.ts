import type { SettlementOptions } from "#calendars";
import type { Txn } from "#model";
import type { FeeRule } from "../fee/fee-rule.js";
import { RuleOutcome } from "../outcome.js";
import { Rule } from "../rule.js";
import type { RuleResult } from "../rule.js";
import { matchById, splitByPayoutId } from "./by-id.js";
import type { IdContext } from "./by-id.js";
import { matchByWindow } from "./by-window.js";
import type { WindowContext } from "./by-window.js";
import { resolveOptions } from "./options.js";
import type { PayoutIdReaders, PayoutRuleOptions, ResolvedPayoutOptions } from "./options.js";
import { noFee } from "./totals.js";
import type { FeeOf } from "./totals.js";

/**
 * Matches payouts in batches (N:1): one credit on the right, such as a PSP
 * transfer on the bank statement, that pays many transactions on the left,
 * such as sales, minus the PSP's fees.
 *
 * Finding which transactions add up to a credit is the subset-sum problem,
 * so the rule never searches for subsets. It forms the groups first and only
 * checks their sums:
 *
 * - **by payout id** (`payoutId`): transactions with the same id and currency
 *   are one payout. One credit equal to the net total → match; a different
 *   amount → `amount_mismatch`; more than one credit → `ambiguous`; no
 *   counterpart → passed on.
 * - **by settlement window** (`settlement`), for transactions without an id:
 *   all the left transactions expected to be paid out on the same day (their
 *   date plus D+N business days) are one group, and its net total must equal
 *   one credit within `toleranceDays` of that day. When more than one group
 *   or credit close the same sum, they become an `ambiguous` break. Groups
 *   larger than `maxGroupSize` (no limit by default) are passed on unchecked.
 *
 * The net total is the sum of the left amounts minus the fee of each sale
 * (positive amount), computed exactly as in {@link FeeRule}. A match records
 * the fees as its `explainedDifference`. A group that does not close is
 * passed on with a rejection saying which credit came closest and by how
 * much it missed, for `explain()`.
 *
 * Runs in O(n log n): groups are indexed by amount and windows found by
 * binary search.
 *
 * @example
 * ```ts
 * const byId = new PayoutRule({
 *   payoutId: { left: (txn) => (txn.original as Sale).payoutId, right: (txn) => txn.reference },
 *   fee: { percent: 3.99 },
 * });
 *
 * const byWindow = new PayoutRule({
 *   settlement: { calendar: calendars.br(), days: 1 },
 *   fee: { percent: 3.99 },
 * });
 *
 * const reconciler = new Reconciler({ rules: [new ReferenceRule(), byWindow] });
 * ```
 */
export class PayoutRule extends Rule {
  /** `"payout"`, recorded in matches, breaks and rejections. */
  readonly name = "payout";

  readonly #options: ResolvedPayoutOptions;
  readonly #idContext: IdContext;
  readonly #windowContext: WindowContext | undefined;

  /** Throws a `TypeError` if an option is invalid, or if there is neither a `payoutId` nor a `settlement`. */
  constructor(options: PayoutRuleOptions = {}) {
    super();

    const resolved = resolveOptions(options);
    const { fee, settlement, toleranceDays, maxGroupSize } = resolved;
    const feeOf: FeeOf = fee === undefined ? noFee : (amount) => fee.feeOf(amount);

    this.#options = resolved;
    this.#idContext = { rule: this.name, feeOf };
    this.#windowContext = settlement && { rule: this.name, feeOf, settlement, toleranceDays, maxGroupSize };
  }

  /** Reads the payout id of each side, when grouping by id. */
  get payoutId(): PayoutIdReaders | undefined {
    return this.#options.payoutId;
  }

  /** When sales are paid out, when grouping by settlement window. */
  get settlement(): SettlementOptions | undefined {
    return this.#options.settlement;
  }

  /** How many days the credit may be from the expected payout date. */
  get toleranceDays(): number {
    return this.#options.toleranceDays;
  }

  /** The fee on each sale, when there is one. */
  get fee(): FeeRule | undefined {
    return this.#options.fee;
  }

  /** The largest group of transactions checked with `settlement`. */
  get maxGroupSize(): number {
    return this.#options.maxGroupSize;
  }

  /**
   * Groups by payout id, then the rest by settlement window, and checks each group's sum.
   *
   * @param left - Remaining transactions from the left (internal) side.
   * @param right - Remaining transactions from the right (external) side.
   * @returns The matches, breaks and rejections, and what is left for the next rule.
   */
  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    const leftSplit = splitByPayoutId(left, this.#options.payoutId?.left);
    const rightSplit = splitByPayoutId(right, this.#options.payoutId?.right);

    matchById(this.#idContext, leftSplit.withId, rightSplit.withId, outcome);

    if (this.#windowContext !== undefined) {
      matchByWindow(this.#windowContext, leftSplit.withoutId, rightSplit.withoutId, outcome);
    }

    return outcome.result(left, right);
  }
}
