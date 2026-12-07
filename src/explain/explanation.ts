import type { BreakType, Rejection, Txn, TxnRef } from "#model";

/**
 * Side of the reconciliation a transaction came from.
 *
 * Use the object for values (`Side.Left`) and the type of the same name for
 * annotations (`side: Side`).
 */
export const Side = {
  /** The internal side, e.g. your database. */
  Left: "left",
  /** The external side, e.g. a bank statement. */
  Right: "right",
} as const;

/** One of the values of {@link Side}: `"left"` or `"right"`. */
export type Side = (typeof Side)[keyof typeof Side];

/**
 * Where a transaction ended up: in a match or in a break.
 *
 * Use the object for values (`ExplanationStatus.Matched`) and the type of the
 * same name for annotations.
 */
export const ExplanationStatus = {
  /** A rule matched the transaction. */
  Matched: "matched",
  /** The transaction ended up in a break. */
  Break: "break",
} as const;

/** One of the values of {@link ExplanationStatus}: `"matched"` or `"break"`. */
export type ExplanationStatus = (typeof ExplanationStatus)[keyof typeof ExplanationStatus];

interface ExplanationBase<T> {
  /** The explained transaction. */
  readonly txn: Txn<T>;

  /** Side the transaction came from. */
  readonly side: Side;

  /** Transactions from the other side in the same match or break (empty when there are none). */
  readonly counterparts: readonly TxnRef[];

  /** Why the transaction matched, or why it is a break. */
  readonly reason: string;

  /**
   * What each rule tried before the transaction was placed, in the order the
   * rules ran, including near misses (a candidate that almost matched).
   */
  readonly attempts: readonly Rejection[];

  /** The whole explanation as readable text, one line per step. */
  readonly text: string;
}

/**
 * Explanation of a matched transaction.
 *
 * @typeParam T - Type of the transaction's original record.
 */
export interface MatchedExplanation<T = unknown> extends ExplanationBase<T> {
  /** The transaction is in a match. */
  readonly status: typeof ExplanationStatus.Matched;

  /** Name of the rule that matched it. */
  readonly rule: string;
}

/**
 * Explanation of a transaction that ended up in a break.
 *
 * @typeParam T - Type of the transaction's original record.
 */
export interface BreakExplanation<T = unknown> extends ExplanationBase<T> {
  /** The transaction is in a break. */
  readonly status: typeof ExplanationStatus.Break;

  /** Kind of break. */
  readonly breakType: BreakType;

  /** When the transaction was expected on the external side, for runs with a settlement term. */
  readonly expectedSettlement?: string;
}

/**
 * Why a transaction matched or did not match, returned by `explain()`.
 * Narrow it by `status`.
 *
 * @typeParam T - Type of the transaction's original record.
 */
export type Explanation<T = unknown> = MatchedExplanation<T> | BreakExplanation<T>;
