/**
 * Stable codes for every error confere throws.
 *
 * Messages may change or be translated; codes never change, so match on
 * `error.code` instead of the message. Each code has a section in
 * [`docs/errors.md`](https://github.com/Dev-Etto/confere/blob/main/docs/errors.md).
 *
 * Use the object for values (`ErrorCode.FloatAmount`) and the type of the same
 * name for annotations (`code: ErrorCode`).
 */
export const ErrorCode = {
  /** An amount is not an integer (e.g. `10.5` instead of `1050`). */
  FloatAmount: "CONFERE_FLOAT_AMOUNT",
  /** An amount is outside the safe integer range (`Number.MAX_SAFE_INTEGER`). */
  UnsafeAmount: "CONFERE_UNSAFE_AMOUNT",
  /** A currency is not a valid ISO 4217 code (e.g. `"BRL"`). */
  InvalidCurrency: "CONFERE_INVALID_CURRENCY",
  /** A date is not a valid calendar date in `YYYY-MM-DD` format. */
  InvalidDate: "CONFERE_INVALID_DATE",
  /** Two transactions in the same source share the same `id`. */
  DuplicateId: "CONFERE_DUPLICATE_ID",
  /** A rule lost, duplicated or invented transactions instead of placing each one exactly once. */
  RuleContract: "CONFERE_RULE_CONTRACT",
} as const;

/** One of the values of {@link ErrorCode}, e.g. `"CONFERE_FLOAT_AMOUNT"`. */
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
