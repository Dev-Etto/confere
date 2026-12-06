/**
 * A transaction in the normalized format used by confere.
 *
 * Every source (your database, a bank statement, a PSP report) is converted to
 * `Txn` before reconciliation, so rules only ever compare the same shape.
 *
 * @typeParam TOriginal - Type of the user's original record, kept in {@link Txn.original}.
 *
 * @example
 * ```ts
 * const txn: Txn<{ orderId: string }> = {
 *   id: "pay_123",
 *   source: "ledger",
 *   amount: 1050, // R$ 10,50
 *   currency: "BRL",
 *   date: "2026-12-03",
 *   reference: "E123",
 *   original: { orderId: "ord_9" },
 * };
 * ```
 */
export interface Txn<TOriginal = unknown> {
  /** Unique identifier of the transaction within its source. */
  readonly id: string;

  /** Name of the source the transaction came from (e.g. `"ledger"`, `"bank"`). */
  readonly source: string;

  /**
   * Amount as an integer in the currency's minor unit (e.g. cents).
   * R$ 10,50 is `1050`. Must be a safe integer; the sign is preserved as given.
   */
  readonly amount: number;

  /** ISO 4217 currency code, e.g. `"BRL"` or `"USD"`. */
  readonly currency: string;

  /** Calendar date in `YYYY-MM-DD` format, with no time or time zone. */
  readonly date: string;

  /** Reference shared by both sides when available (e.g. a Pix `txid` or an invoice number). */
  readonly reference?: string;

  /** Other party of the transaction (payer or payee), when known. */
  readonly counterparty?: string;

  /**
   * The user's original record, kept untouched for context.
   * To keep a {@link Report} serializable, it must be JSON-safe (no `Date`, `Map`, functions, etc.).
   */
  readonly original?: TOriginal;
}
