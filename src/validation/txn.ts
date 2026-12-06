import { ConfereError, ErrorCode } from "../errors/index.js";
import type { Txn } from "../model/index.js";
import { isValidDate } from "./date.js";
import { HINTS } from "./hints.js";

const CURRENCY_FORMAT = /^[A-Z]{3}$/;

/**
 * Quotes a value for an error message, e.g. `pay_123` → `"pay_123"`.
 *
 * @param value - The value to quote.
 * @returns The value as it would appear in code.
 */
function quote(value: unknown): string {
  return typeof value === "string" ? JSON.stringify(value) : String(value);
}

/**
 * Checks that an amount is a safe integer.
 *
 * @param amount - The amount to check.
 * @param id - The quoted id of the transaction, for the error message.
 * @throws {@link ConfereError} `CONFERE_FLOAT_AMOUNT` or `CONFERE_UNSAFE_AMOUNT`.
 */
function assertAmount(amount: unknown, id: string): void {
  if (typeof amount !== "number") {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: `amount ${quote(amount)} (txn ${id}) is a ${typeof amount}, not a number.`,
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isFinite(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: `amount ${amount} (txn ${id}) is not a finite number.`,
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isInteger(amount)) {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: `amount ${amount} (txn ${id}) is not an integer.`,
      hint: HINTS.minorUnits,
    });
  }

  if (!Number.isSafeInteger(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: `amount ${amount} (txn ${id}) is outside the safe integer range.`,
      hint: HINTS.safeRange,
    });
  }
}

/**
 * Checks that a currency is three uppercase letters (ISO 4217 format).
 *
 * @param currency - The currency to check.
 * @param id - The quoted id of the transaction, for the error message.
 * @throws {@link ConfereError} `CONFERE_INVALID_CURRENCY`.
 */
function assertCurrency(currency: unknown, id: string): void {
  if (typeof currency === "string" && CURRENCY_FORMAT.test(currency)) {
    return;
  }

  throw new ConfereError(ErrorCode.InvalidCurrency, {
    message: `currency ${quote(currency)} (txn ${id}) is not a valid ISO 4217 code.`,
    hint: HINTS.currency,
  });
}

/**
 * Checks that a date is a real calendar date in `YYYY-MM-DD` format.
 *
 * @param date - The date to check.
 * @param id - The quoted id of the transaction, for the error message.
 * @throws {@link ConfereError} `CONFERE_INVALID_DATE`.
 */
function assertDate(date: unknown, id: string): void {
  if (isValidDate(date)) {
    return;
  }

  throw new ConfereError(ErrorCode.InvalidDate, {
    message: `date ${quote(date)} (txn ${id}) is not a valid date in YYYY-MM-DD format.`,
    hint: HINTS.date,
  });
}

/**
 * Builds a key that identifies a transaction within its source.
 *
 * The source length prefix keeps keys unambiguous: `("ab", "c")` and
 * `("a", "bc")` give different keys.
 *
 * @param txn - The transaction.
 * @returns A key unique for each `(source, id)` pair.
 */
function sourceKey(txn: Txn): string {
  return `${txn.source.length}:${txn.source}${txn.id}`;
}

/**
 * Checks the amount, currency and date of a transaction.
 *
 * Throws a {@link ConfereError} on the first problem found. The message names
 * the transaction's `id` and says how to fix the problem.
 *
 * @param txn - The transaction to check.
 * @throws {@link ConfereError} with one of these codes:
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
  const id = quote(txn.id);

  assertAmount(txn.amount, id);
  assertCurrency(txn.currency, id);
  assertDate(txn.date, id);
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
        message: `txn ${quote(txn.id)} appears more than once in source ${quote(txn.source)}.`,
        hint: HINTS.uniqueId,
      });
    }

    seen.add(key);
  }
}
