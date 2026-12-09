import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { assertAmount } from "./amount.js";
import { assertCurrency } from "./currency.js";
import { isValidDate } from "./date.js";
import { HINTS } from "./hints.js";
import { quote } from "./quote.js";
import { assertTxnShape } from "./shape.js";

function assertDate(date: unknown, where: () => string): void {
  if (isValidDate(date)) {
    return;
  }

  throw new ConfereError(ErrorCode.InvalidDate, {
    message: HINTS.invalidDate(quote(date), where()),
    hint: HINTS.date,
  });
}

/** The source length prefix keeps `("ab", "c")` and `("a", "bc")` from colliding. */
function sourceKey(txn: Txn): string {
  return `${txn.source.length}:${txn.source}${txn.id}`;
}

/**
 * Checks the shape, amount, currency and date of a transaction.
 *
 * Throws a {@link ConfereError} on the first problem found. The message names
 * the transaction's `id` and says how to fix the problem.
 *
 * @param txn - The transaction to check.
 * @throws {@link ConfereError} with one of these codes:
 * - `CONFERE_INVALID_TXN` if it is not an object, `id` or `source` is not a non-empty string, or `reference` or `counterparty` is not text;
 * - `CONFERE_FLOAT_AMOUNT` if `amount` is not a number or not an integer;
 * - `CONFERE_UNSAFE_AMOUNT` if `amount` is `NaN`, `Infinity` or outside the safe integer range;
 * - `CONFERE_INVALID_CURRENCY` if `currency` is not three uppercase letters;
 * - `CONFERE_INVALID_DATE` if `date` is not a real `YYYY-MM-DD` date.
 *
 * @example
 * ```ts
 * assertValidTxn({ id: "pay_123", source: "ledger", amount: 10.5, currency: "BRL", date: "2026-12-03" });
 * // ConfereError [CONFERE_FLOAT_AMOUNT]: amount 10.5 (txn "pay_123") is not an integer.
 * ```
 */
export function assertValidTxn(txn: Txn): void {
  assertTxnShape(txn);
  const where = () => HINTS.txnWhere(quote(txn.id));

  assertAmount(txn.amount, where);
  assertCurrency(txn.currency, where);
  assertDate(txn.date, where);
}

/**
 * Checks every transaction with {@link assertValidTxn} and makes sure no two
 * transactions in the same source share an `id`. Runs in a single pass.
 *
 * @param txns - The transactions to check, possibly from more than one source.
 * @throws {@link ConfereError} with any code thrown by {@link assertValidTxn},
 * or `CONFERE_DUPLICATE_ID` if an `id` repeats within a source.
 *
 * @example
 * ```ts
 * assertValidTxns([
 *   { id: "pay_123", source: "ledger", amount: 1050, currency: "BRL", date: "2026-12-03" },
 *   { id: "pay_123", source: "ledger", amount: 2000, currency: "BRL", date: "2026-12-04" },
 * ]);
 * // ConfereError [CONFERE_DUPLICATE_ID]: txn "pay_123" appears more than once in source "ledger".
 * ```
 */
export function assertValidTxns(txns: readonly Txn[]): void {
  const seen = new Set<string>();

  for (const txn of txns) {
    assertValidTxn(txn);

    const key = sourceKey(txn);
    if (seen.has(key)) {
      throw new ConfereError(ErrorCode.DuplicateId, {
        message: HINTS.duplicateId(quote(txn.id), quote(txn.source)),
        hint: HINTS.uniqueId,
      });
    }

    seen.add(key);
  }
}
