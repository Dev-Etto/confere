import fc from "fast-check";
import { ConfereError, ErrorCode, currencyDecimals, formatMoney, toMinor } from "confere";

const NBSP = " ";
const NARROW_NBSP = " ";
const NUM_RUNS = 500;

function catchConfereError(fn: () => unknown): ConfereError {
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

describe("currencyDecimals", () => {
  it.each([
    ["BRL", 2],
    ["USD", 2],
    ["EUR", 2],
    ["JPY", 0],
    ["KRW", 0],
    ["BHD", 3],
    ["KWD", 3],
    ["CLF", 4],
    ["XYZ", 2],
  ])("gives %s %i decimal places", (currency, decimals) => {
    expect(currencyDecimals(currency)).toBe(decimals);
  });

  it.each(["brl", "R$", "BRLX", ""])("throws CONFERE_INVALID_CURRENCY for %p", (currency) => {
    const error = catchConfereError(() => currencyDecimals(currency));

    expect(error.code).toBe(ErrorCode.InvalidCurrency);
    expect(error.message).toContain(
      `currency ${JSON.stringify(currency)} is not a valid ISO 4217 code.`,
    );
  });
});

describe("toMinor with numbers", () => {
  it.each([
    [19.99, "BRL", 1999],
    [0.3, "BRL", 30],
    [1.1, "USD", 110],
    [1234.56, "USD", 123456],
    [-10.5, "BRL", -1050],
    [0, "BRL", 0],
    [1234, "JPY", 1234],
    [1.005, "BHD", 1005],
    [0.001, "BHD", 1],
    [12.3456, "CLF", 123456],
    [Number.MAX_SAFE_INTEGER, "JPY", Number.MAX_SAFE_INTEGER],
  ])("converts %p %s to %p", (value, currency, minor) => {
    expect(toMinor(value, currency)).toBe(minor);
  });

  it("returns 0, not -0, for -0", () => {
    expect(Object.is(toMinor(-0, "BRL"), 0)).toBe(true);
  });

  it("adds exactly when each value is converted first", () => {
    expect(toMinor(0.1, "BRL") + toMinor(0.2, "BRL")).toBe(30);
  });

  it("rejects 0.1 + 0.2 instead of rounding it", () => {
    const error = catchConfereError(() => toMinor(0.1 + 0.2, "BRL"));

    expect(error.code).toBe(ErrorCode.TooManyDecimals);
    expect(error.message).toContain(
      "value 0.30000000000000004 has more decimal places than BRL allows (2).",
    );
  });

  it.each([
    [1.1 * 3, "BRL"],
    [10.555, "BRL"],
    [1.5, "JPY"],
    [1.0005, "BHD"],
    [1e-7, "BRL"],
  ])("throws CONFERE_TOO_MANY_DECIMALS for %p %s", (value, currency) => {
    expect(catchConfereError(() => toMinor(value, currency)).code).toBe(ErrorCode.TooManyDecimals);
  });

  it.each([
    [Number.NaN, "BRL"],
    [Number.POSITIVE_INFINITY, "BRL"],
    [1e21, "BRL"],
    [Number.MAX_SAFE_INTEGER, "BRL"],
    [2 ** 53, "JPY"],
  ])("throws CONFERE_UNSAFE_AMOUNT for %p %s", (value, currency) => {
    expect(catchConfereError(() => toMinor(value, currency)).code).toBe(ErrorCode.UnsafeAmount);
  });

  it("checks the currency first", () => {
    expect(catchConfereError(() => toMinor(Number.NaN, "brl")).code).toBe(
      ErrorCode.InvalidCurrency,
    );
  });

  it("ignores the locale", () => {
    expect(toMinor(1.5, "BRL", { locale: "pt-BR" })).toBe(150);
  });
});

describe("toMinor with text", () => {
  it.each([
    ["R$ 1.234,56", "BRL", 123456],
    [`R$${NBSP}1.234,56`, "BRL", 123456],
    ["1,234.56", "USD", 123456],
    ["$1,234,567.89", "USD", 123456789],
    ["1234.56", "USD", 123456],
    ["1234,56", "BRL", 123456],
    ["12,5", "BRL", 1250],
    ["1.234.567", "BRL", 123456700],
    ["1,234,567", "USD", 123456700],
    ["10", "BRL", 1000],
    ["-R$ 10,50", "BRL", -1050],
    ["10,50-", "BRL", -1050],
    ["−10.50", "USD", -1050],
    ["USD 10.50", "USD", 1050],
    [`1${NARROW_NBSP}234,56${NBSP}€`, "EUR", 123456],
    ["¥1235", "JPY", 1235],
    ["¥ 12,345,678", "JPY", 12345678],
    ["100.00", "JPY", 100],
    ["1,50", "BRL", 150],
    ["BHD 1234.567", "BHD", 1234567],
    ["0.123", "BHD", 123],
    ["-0,00", "BRL", 0],
    ["90,071,992,547,409.91", "USD", Number.MAX_SAFE_INTEGER],
    ["-90,071,992,547,409.91", "USD", Number.MIN_SAFE_INTEGER],
  ])("converts %p %s to %p", (text, currency, minor) => {
    expect(toMinor(text, currency)).toBe(minor);
  });

  it.each([
    ["1.234", "BRL", "."],
    ["1,234", "USD", ","],
    ["-R$ 123.456", "BRL", "."],
    ["BHD 12.345", "BHD", "."],
  ])("throws CONFERE_AMBIGUOUS_MONEY_TEXT for %p %s", (text, currency, separator) => {
    const error = catchConfereError(() => toMinor(text, currency));

    expect(error.code).toBe(ErrorCode.AmbiguousMoneyText);
    expect(error.message).toContain(
      `value ${JSON.stringify(text)} is ambiguous: "${separator}" can be a thousands or a decimal separator.`,
    );
  });

  it.each([
    "",
    "   ",
    "R$",
    "abc",
    "R$ abc",
    "1,2,3",
    "1..5",
    "10.5.3",
    "--10",
    "-10-",
    "(10.00)",
    ".5",
    "12,",
    "1'234.56",
    "12abc34",
    "1e5",
    "10 USD 50",
    "10 50",
    "1 2345",
  ])("throws CONFERE_INVALID_MONEY_TEXT for %p", (text) => {
    const error = catchConfereError(() => toMinor(text, "BRL"));

    expect(error.code).toBe(ErrorCode.InvalidMoneyText);
    expect(error.message).toContain(`value ${JSON.stringify(text)} is not a money amount in BRL.`);
  });

  it.each([null, undefined, {}, 10n])(
    "throws CONFERE_INVALID_MONEY_TEXT for the non-string %p",
    (value) => {
      const error = catchConfereError(() => toMinor(value as never, "BRL"));

      expect(error.code).toBe(ErrorCode.InvalidMoneyText);
      expect(error.message).toContain("not a number or a money text.");
    },
  );

  it.each([
    ["10.5555", "BRL"],
    ["1.5", "JPY"],
    ["1,2345", "BHD"],
  ])("throws CONFERE_TOO_MANY_DECIMALS for %p %s", (text, currency) => {
    const error = catchConfereError(() => toMinor(text, currency));

    expect(error.code).toBe(ErrorCode.TooManyDecimals);
    expect(error.message).toContain(
      `value ${JSON.stringify(text)} has more decimal places than ${currency}`,
    );
  });

  it("throws CONFERE_UNSAFE_AMOUNT beyond the safe integer range", () => {
    const error = catchConfereError(() => toMinor("R$ 90.071.992.547.409,92", "BRL"));

    expect(error.code).toBe(ErrorCode.UnsafeAmount);
  });
});

describe("toMinor with spaces grouping thousands", () => {
  it.each([
    ["1 234,56", 123456],
    ["R$ 1 234 567,00", 123456700],
    ["- R$ 10,00", -1000],
    ["10,00 -", -1000],
  ])("reads %p", (text, minor) => {
    expect(toMinor(text, "BRL", { locale: "pt-BR" })).toBe(minor);
  });
});

describe("toMinor with a locale", () => {
  it.each([
    ["1.234", "BRL", "pt-BR", 123400],
    ["R$ 1.234,56", "BRL", "pt-BR", 123456],
    ["1,234", "USD", "en-US", 123400],
    ["-$1,234.56", "USD", "en-US", -123456],
    ["1.234", "BHD", "en-US", 1234],
    ["BHD 1,234.567", "BHD", "en-US", 1234567],
    ["¥1,235", "JPY", "ja-JP", 1235],
    ["1.234,56 kr.", "DKK", "da-DK", 123456],
    ["₹12,34,567.89", "INR", "en-IN", 123456789],
    ["1.234.567", "EUR", "es-ES", 123456700],
    ["1234,5", "EUR", "de-DE", 123450],
  ])("converts %p %s in %s to %p", (text, currency, locale, minor) => {
    expect(toMinor(text, currency, { locale })).toBe(minor);
  });

  it.each([
    ["12.5", "BRL", "pt-BR"],
    ["1,234.56", "BRL", "pt-BR"],
    ["1.234,56", "USD", "en-US"],
    ["12,5", "USD", "en-US"],
  ])("throws CONFERE_INVALID_MONEY_TEXT for %p %s in %s", (text, currency, locale) => {
    expect(catchConfereError(() => toMinor(text, currency, { locale })).code).toBe(
      ErrorCode.InvalidMoneyText,
    );
  });
});

describe("formatMoney", () => {
  it.each([
    [123456, "BRL", "pt-BR", `R$${NBSP}1.234,56`],
    [5, "BRL", "pt-BR", `R$${NBSP}0,05`],
    [-123456, "USD", "en-US", "-$1,234.56"],
    [-5, "USD", "en-US", "-$0.05"],
    [Number.MAX_SAFE_INTEGER, "USD", "en-US", "$90,071,992,547,409.91"],
    [1235, "JPY", "en-US", "¥1,235"],
    [0, "JPY", "en-US", "¥0"],
    [1234, "BHD", "en-US", `BHD${NBSP}1.234`],
    [1234567, "BHD", "en-US", `BHD${NBSP}1,234.567`],
  ])("formats %p %s in %s as %p", (minor, currency, locale, text) => {
    expect(formatMoney(minor, currency, locale)).toBe(text);
  });

  it("uses the runtime's locale by default", () => {
    expect(formatMoney(100, "USD")).toBe(
      new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(1),
    );
  });

  it.each([
    [10.5, ErrorCode.FloatAmount],
    [Number.NaN, ErrorCode.UnsafeAmount],
    [Number.MAX_SAFE_INTEGER + 1, ErrorCode.UnsafeAmount],
  ])("rejects the amount %p with %s", (minor, code) => {
    expect(catchConfereError(() => formatMoney(minor, "BRL", "pt-BR")).code).toBe(code);
  });

  it("rejects an invalid currency", () => {
    expect(catchConfereError(() => formatMoney(100, "brl", "pt-BR")).code).toBe(
      ErrorCode.InvalidCurrency,
    );
  });
});

describe("round trip", () => {
  const currencies = ["BRL", "USD", "EUR", "JPY", "BHD", "CLF", "INR", "CHF", "DKK"];
  const locales = [
    "pt-BR",
    "en-US",
    "de-DE",
    "fr-FR",
    "de-CH",
    "en-IN",
    "ja-JP",
    "es-ES",
    "da-DK",
    "sv-SE",
    "he-IL",
    "ar-EG",
    "fa-IR",
    "bn-BD",
    "mr-IN",
    "my-MM",
  ];

  it("reads back what formatMoney writes, in every locale", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: Number.MIN_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER }),
        fc.constantFrom(...currencies),
        fc.constantFrom(...locales),
        (minor, currency, locale) => {
          expect(toMinor(formatMoney(minor, currency, locale), currency, { locale })).toBe(minor);
        },
      ),
      { numRuns: NUM_RUNS },
    );
  });
});
