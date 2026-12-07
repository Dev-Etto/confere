import type { Txn } from "./txn.js";

/**
 * Kinds of divergence (break) a reconciliation can report.
 *
 * Use the object for values (`BreakType.Duplicate`) and the type of the same
 * name for annotations (`type: BreakType`).
 */
export const BreakType = {
  /** Present on the left (internal) side, missing on the right (external) side. */
  MissingExternal: "missing_external",
  /** Present on the right (external) side, missing on the left (internal) side. */
  MissingInternal: "missing_internal",
  /** Both sides were paired, but the amounts differ without an explanation. */
  AmountMismatch: "amount_mismatch",
  /** The same transaction appears more than once within a source. */
  Duplicate: "duplicate",
  /** More than one candidate fits, so no match was chosen. */
  Ambiguous: "ambiguous",
  /** Not found on the other side yet, but still within the settlement period. */
  PendingSettlement: "pending_settlement",
} as const;

/** One of the values of {@link BreakType}, e.g. `"missing_external"`. */
export type BreakType = (typeof BreakType)[keyof typeof BreakType];

/**
 * A divergence found during reconciliation: transactions that could not be
 * matched, or that matched only partially.
 *
 * @typeParam TLeft - Type of the original records on the left (internal) side.
 * @typeParam TRight - Type of the original records on the right (external) side.
 */
export interface Break<TLeft = unknown, TRight = unknown> {
  /** Kind of divergence. */
  readonly type: BreakType;

  /** Transactions from the left side involved in the break (may be empty). */
  readonly left: readonly Txn<TLeft>[];

  /** Transactions from the right side involved in the break (may be empty). */
  readonly right: readonly Txn<TRight>[];

  /** Human-readable explanation of why this is a break. */
  readonly reason: string;

  /**
   * When the transaction was expected on the external side (`YYYY-MM-DD`),
   * for `pending_settlement` and `missing_external` breaks of a run with a
   * settlement term.
   */
  readonly expectedSettlement?: string;
}
