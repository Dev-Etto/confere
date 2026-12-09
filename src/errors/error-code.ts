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
  /** A value has more decimal places than its currency allows (e.g. `10.555` in BRL). */
  TooManyDecimals: "CONFERE_TOO_MANY_DECIMALS",
  /** A money text cannot be read as an amount (e.g. `"R$ abc"` or `"1,2,3"`). */
  InvalidMoneyText: "CONFERE_INVALID_MONEY_TEXT",
  /** A money text could be read in two ways (e.g. `"1.234"`: 1234 or 1.234) and no locale was given. */
  AmbiguousMoneyText: "CONFERE_AMBIGUOUS_MONEY_TEXT",
  /** A CSV cannot be read: an unclosed quote, a row with the wrong number of fields, or bytes in the wrong encoding. */
  InvalidCsv: "CONFERE_INVALID_CSV",
  /** A transaction is not an object, or its `id`, `source`, `reference` or `counterparty` has the wrong type. */
  InvalidTxn: "CONFERE_INVALID_TXN",
  /** The same source appears on both sides of a reconciliation. */
  SharedSource: "CONFERE_SHARED_SOURCE",
  /** An OFX file cannot be read: no statement, or a transaction without a required field or with an invalid date or amount. */
  InvalidOfx: "CONFERE_INVALID_OFX",
  /** A CNAB return file cannot be read: a line of the wrong width, an unknown bank, or an invalid date or amount. */
  InvalidCnab: "CONFERE_INVALID_CNAB",
} as const;

/** One of the values of {@link ErrorCode}, e.g. `"CONFERE_FLOAT_AMOUNT"`. */
export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode];
