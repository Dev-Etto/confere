import { ConfereError, ErrorCode, assertValidTxn, assertValidTxns, isValidDate } from "../index.js";
import type { Txn } from "../index.js";

const valid: Txn = {
  id: "pay_123",
  source: "ledger",
  amount: 1050,
  currency: "BRL",
  date: "2026-12-03",
};

/**
 * Runs `fn` and returns the ConfereError it throws.
 */
function catchConfereError(fn: () => void): ConfereError {
  try {
    fn();
  } catch (error) {
    if (error instanceof ConfereError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected a ConfereError to be thrown");
}

/** Builds a transaction with an invalid value for testing, bypassing the types. */
const withField = (field: keyof Txn, value: unknown): Txn => ({ ...valid, [field]: value }) as Txn;

describe("isValidDate", () => {
  it.each(["2026-12-03", "2026-01-01", "2026-12-31", "2028-02-29", "2000-02-29", "0001-01-01"])(
    "accepts %s",
    (value) => {
      expect(isValidDate(value)).toBe(true);
    },
  );

  it.each([
    ["a day that does not exist", "2026-02-29"],
    ["Feb 29 in a century that is not a leap year", "1900-02-29"],
    ["April 31", "2026-04-31"],
    ["month 13", "2026-13-01"],
    ["month 00", "2026-00-10"],
    ["day 00", "2026-12-00"],
    ["a local format", "03/12/2026"],
    ["a timestamp", "2026-12-03T10:00:00Z"],
    ["no zero padding", "2026-1-5"],
    ["surrounding spaces", " 2026-12-03 "],
    ["an empty string", ""],
  ])("rejects %s (%j)", (_case, value) => {
    expect(isValidDate(value)).toBe(false);
  });

  it.each([null, undefined, 20261203, new Date("2026-12-03")])("rejects the non-string %p", (value) => {
    expect(isValidDate(value)).toBe(false);
  });
});

describe("assertValidTxn", () => {
  it("accepts a valid transaction", () => {
    expect(() => assertValidTxn(valid)).not.toThrow();
  });

  it("accepts negative and zero amounts", () => {
    expect(() => assertValidTxn({ ...valid, amount: -1050 })).not.toThrow();
    expect(() => assertValidTxn({ ...valid, amount: 0 })).not.toThrow();
  });

  it.each([
    [ErrorCode.FloatAmount, "amount", 10.5],
    [ErrorCode.FloatAmount, "amount", "1050"],
    [ErrorCode.UnsafeAmount, "amount", Number.MAX_SAFE_INTEGER + 1],
    [ErrorCode.UnsafeAmount, "amount", Number.MIN_SAFE_INTEGER - 1],
    [ErrorCode.UnsafeAmount, "amount", Number.NaN],
    [ErrorCode.UnsafeAmount, "amount", Number.POSITIVE_INFINITY],
    [ErrorCode.InvalidCurrency, "currency", "brl"],
    [ErrorCode.InvalidCurrency, "currency", "R$"],
    [ErrorCode.InvalidCurrency, "currency", "BRLX"],
    [ErrorCode.InvalidCurrency, "currency", undefined],
    [ErrorCode.InvalidDate, "date", "2026-02-29"],
    [ErrorCode.InvalidDate, "date", "03/12/2026"],
    [ErrorCode.InvalidDate, "date", "2026-12-03T10:00:00Z"],
  ] as const)("throws %s for %s %p", (code, field, value) => {
    const error = catchConfereError(() => assertValidTxn(withField(field, value)));

    expect(error.code).toBe(code);
    expect(error.message).toContain('(txn "pay_123")');
  });

  it("says when the amount is not a number at all", () => {
    const error = catchConfereError(() => assertValidTxn(withField("amount", "1050")));

    expect(error.message).toContain('amount "1050" (txn "pay_123") is a string, not a number.');
  });

  it("checks the amount first, then the currency, then the date", () => {
    const txn = { ...valid, amount: 10.5, currency: "brl", date: "2026-02-29" };

    expect(catchConfereError(() => assertValidTxn(txn)).code).toBe(ErrorCode.FloatAmount);
  });
});

describe("assertValidTxns", () => {
  it("accepts an empty list", () => {
    expect(() => assertValidTxns([])).not.toThrow();
  });

  it("accepts the same id in different sources", () => {
    expect(() =>
      assertValidTxns([valid, { ...valid, source: "bank" }, { ...valid, id: "pay_124" }]),
    ).not.toThrow();
  });

  it("does not confuse source and id boundaries", () => {
    expect(() =>
      assertValidTxns([
        { ...valid, source: "ab", id: "c" },
        { ...valid, source: "a", id: "bc" },
      ]),
    ).not.toThrow();
  });

  it("throws CONFERE_DUPLICATE_ID when an id repeats within a source", () => {
    const error = catchConfereError(() =>
      assertValidTxns([valid, { ...valid, id: "pay_124" }, { ...valid, amount: 2000 }]),
    );

    expect(error.code).toBe(ErrorCode.DuplicateId);
    expect(error.message).toContain('txn "pay_123"');
    expect(error.message).toContain('source "ledger"');
  });

  it("validates each transaction", () => {
    const error = catchConfereError(() =>
      assertValidTxns([valid, { ...valid, id: "pay_124", amount: 10.5 }]),
    );

    expect(error.code).toBe(ErrorCode.FloatAmount);
    expect(error.message).toContain('(txn "pay_124")');
  });
});
