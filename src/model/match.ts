import type { Txn } from "./txn.js";

/**
 * A known difference between the two sides of a match, such as a PSP fee.
 */
export interface ExplainedDifference {
  /** Left total minus right total, in the currency's minor unit (e.g. a fee of R$ 3,99 is `399`). */
  readonly amount: number;

  /** What the difference is, e.g. `"fee"`. */
  readonly reason: string;
}

/**
 * Transactions from both sides that a rule considered the same.
 *
 * Each side holds a list so that grouped matches (e.g. many sales paid in a
 * single payout, N:1) use the same shape as 1:1 matches.
 *
 * @typeParam TLeft - Type of the original records on the left (internal) side.
 * @typeParam TRight - Type of the original records on the right (external) side.
 */
export interface Match<TLeft = unknown, TRight = unknown> {
  /** Transactions from the left side (at least one). */
  readonly left: readonly Txn<TLeft>[];

  /** Transactions from the right side (at least one). */
  readonly right: readonly Txn<TRight>[];

  /** Name of the rule that produced the match, e.g. `"reference"`. */
  readonly rule: string;

  /** Human-readable explanation of why the transactions matched. */
  readonly reason: string;

  /** Difference between the sides that the rule accounted for, when there is one. */
  readonly explainedDifference?: ExplainedDifference;
}
