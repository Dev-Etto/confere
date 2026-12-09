/**
 * Fields that can identify a duplicate when a transaction has no `reference`.
 *
 * Use the object for values (`DuplicateField.Amount`) and the type of the same
 * name for annotations.
 */
export const DuplicateField = {
  /** Same amount in the same currency. */
  Amount: "amount",
  /** Same date. */
  Date: "date",
  /** Same counterparty. */
  Counterparty: "counterparty",
} as const;

/** One of the values of {@link DuplicateField}, e.g. `"amount"`. */
export type DuplicateField = (typeof DuplicateField)[keyof typeof DuplicateField];

/**
 * How duplicates are found within each source.
 *
 * Two transactions of the same source with the same `reference`, amount and
 * date are duplicates; with the same reference and another amount or date
 * (installments, a refund) they are not, and the rules decide. Transactions
 * without a reference are only compared when
 * `fields` is set, because two real payments can share amount, date and
 * counterparty (e.g. two coffees on the same day).
 *
 * @example
 * ```ts
 * const options: DuplicateOptions = { fields: ["amount", "date", "counterparty"] };
 * ```
 */
export interface DuplicateOptions {
  /**
   * Fields that, all equal, make two transactions without a reference
   * duplicates. A transaction missing one of them is never a duplicate.
   * Default: `[]` (only references are compared).
   */
  readonly fields?: readonly DuplicateField[];
}
