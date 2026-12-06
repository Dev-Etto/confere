/**
 * Points to a transaction by its `source` and `id`, without copying it.
 */
export interface TxnRef {
  /** Source of the transaction, e.g. `"ledger"`. */
  readonly source: string;

  /** Id of the transaction within its source. */
  readonly id: string;
}

/**
 * Why a rule did not match a transaction: either a candidate it looked at and
 * discarded (a near miss), or the fact that no candidate was found at all.
 *
 * Rejections are the raw material of `explain()`: they answer "why didn't
 * this payment match?" without manual investigation.
 *
 * @example
 * ```ts
 * const nearMiss: Rejection = {
 *   rule: "amount-date",
 *   txn: { source: "ledger", id: "pay_123" },
 *   candidate: { source: "bank", id: "stmt_88" },
 *   reason: "same amount, but 1 day outside the ±2 day window",
 * };
 * ```
 */
export interface Rejection {
  /** Name of the rule that rejected the match. */
  readonly rule: string;

  /** The transaction that was not matched. */
  readonly txn: TxnRef;

  /** The candidate from the other side that was discarded, when there was one. */
  readonly candidate?: TxnRef;

  /** Human-readable explanation, e.g. `txid "E123" not found in the statement`. */
  readonly reason: string;
}
