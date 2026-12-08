import { assertAmount } from "#validation";
import { currencyDecimals } from "./decimals.js";

const NO_DECIMALS = 0;
const ZERO_DIGIT = "0";
const MINUS = "-";

/** Places the decimal point by slicing the digits, so no division is involved. */
function toDecimalText(minor: number, decimals: number): Intl.StringNumericLiteral {
  const sign = minor < 0 ? MINUS : "";
  const digits = String(Math.abs(minor)).padStart(decimals + 1, ZERO_DIGIT);
  if (decimals === NO_DECIMALS) {
    return `${sign}${digits}` as Intl.StringNumericLiteral;
  }

  const point = digits.length - decimals;
  return `${sign}${digits.slice(0, point)}.${digits.slice(point)}` as Intl.StringNumericLiteral;
}

/** Creating an `Intl.NumberFormat` costs far more than formatting, so each one is kept per locale and currency. */
const formatters = new Map<string, Intl.NumberFormat>();

function formatterOf(currency: string, decimals: number, locale: string | undefined): Intl.NumberFormat {
  const key = `${locale ?? ""}|${currency}`;
  const cached = formatters.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const formatter = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  formatters.set(key, formatter);
  return formatter;
}

/**
 * Formats an amount in minor units with `Intl.NumberFormat`, always showing
 * exactly the currency's decimal places (see {@link currencyDecimals}).
 *
 * The amount is passed to `Intl` as exact decimal text, never divided as a
 * float. The output uses the locale's spaces, often no-break spaces
 * (`U+00A0`, `U+202F`), so compare it with that in mind.
 *
 * @param minor - Amount in the currency's minor unit, a safe integer (e.g. `123456` for R$ 1.234,56).
 * @param currency - Three-letter ISO 4217 code in uppercase, e.g. `"BRL"`.
 * @param locale - BCP 47 locale, e.g. `"pt-BR"`. Defaults to the runtime's locale.
 * @returns The formatted amount, which {@link toMinor} reads back with the same locale.
 * @throws {@link ConfereError} with one of these codes:
 * - `CONFERE_FLOAT_AMOUNT` if `minor` is not an integer;
 * - `CONFERE_UNSAFE_AMOUNT` if `minor` is `NaN`, `Infinity` or outside the safe integer range;
 * - `CONFERE_INVALID_CURRENCY` if `currency` is not three uppercase letters.
 *
 * @example
 * ```ts
 * formatMoney(123456, "BRL", "pt-BR"); // "R$ 1.234,56"
 * formatMoney(-123456, "USD", "en-US"); // "-$1,234.56"
 * formatMoney(1235, "JPY", "en-US"); // "¥1,235"
 * formatMoney(1234, "BHD", "en-US"); // "BHD 1.234"
 * ```
 */
export function formatMoney(minor: number, currency: string, locale?: string): string {
  assertAmount(minor);
  const decimals = currencyDecimals(currency);

  return formatterOf(currency, decimals, locale).format(toDecimalText(minor, decimals));
}
