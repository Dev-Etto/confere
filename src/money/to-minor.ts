import { ConfereError, ErrorCode } from "#errors";
import { quote } from "#validation";
import { toMinorUnits } from "./decimal.js";
import type { DecimalNumber, MoneySource } from "./decimal.js";
import { currencyDecimals } from "./decimals.js";
import { HINTS } from "./hints.js";
import { parseNumber } from "./number.js";
import { parseMoneyText } from "./text.js";

/**
 * Options for {@link toMinor}.
 */
export interface ToMinorOptions {
  /**
   * BCP 47 locale the text is written in, e.g. `"pt-BR"`. Its decimal and
   * group separators are used instead of being inferred. Ignored for numbers.
   */
  readonly locale?: string;
}

function parseValue(value: unknown, source: MoneySource, locale?: string): DecimalNumber {
  if (typeof value === "number") {
    return parseNumber(value, source);
  }

  if (typeof value === "string") {
    return parseMoneyText(value, source, locale);
  }

  throw new ConfereError(ErrorCode.InvalidMoneyText, {
    message: `value ${quote(value)} is a ${typeof value}, not a number or a money text.`,
    hint: HINTS.moneyText,
  });
}

/**
 * Converts a value in major units (e.g. reais) to an integer in the
 * currency's minor unit (e.g. centavos), without float arithmetic.
 *
 * - A **number** is read through its shortest text (`String(19.99)` is
 *   `"19.99"`), so `19.99` gives `1999` instead of `1998.9999999999998`. A
 *   float error such as `0.1 + 0.2` (`0.30000000000000004`) is rejected rather
 *   than silently rounded.
 * - A **text** may have a currency symbol or code, spaces and a sign before or
 *   after it (`"R$ 1.234,56"`, `"-$1,234.56"`, `"1.234,56 €"`). With
 *   `options.locale`, the locale's separators are used. Without it, the last
 *   of `.` and `,` is the decimal separator; a text that could be read both ways
 *   (`"1.234"`) is rejected.
 *
 * The number of decimal places comes from {@link currencyDecimals}. Trailing
 * zeros beyond it are fine (`"100.00"` in JPY is `100`), other digits are not.
 *
 * @param value - Amount in major units, as a number or a money text.
 * @param currency - Three-letter ISO 4217 code in uppercase, e.g. `"BRL"`.
 * @param options - The locale the text is written in.
 * @returns The amount in minor units, a safe integer.
 * @throws {@link ConfereError} with one of these codes:
 * - `CONFERE_INVALID_CURRENCY` if `currency` is not three uppercase letters;
 * - `CONFERE_TOO_MANY_DECIMALS` if the value has more decimal places than the currency;
 * - `CONFERE_INVALID_MONEY_TEXT` if the value is not a number or a readable money text;
 * - `CONFERE_AMBIGUOUS_MONEY_TEXT` if the text could be read two ways and no locale was given;
 * - `CONFERE_UNSAFE_AMOUNT` if the value is `NaN`, `Infinity` or outside the safe integer range in minor units.
 *
 * @example
 * ```ts
 * toMinor(19.99, "BRL"); // 1999
 * toMinor("R$ 1.234,56", "BRL"); // 123456
 * toMinor("1,234.56", "USD"); // 123456
 * toMinor("1.234", "BRL", { locale: "pt-BR" }); // 123400
 * toMinor("¥1,235", "JPY", { locale: "ja-JP" }); // 1235
 * toMinor("1.234", "BHD", { locale: "en-US" }); // 1234
 * toMinor(0.1 + 0.2, "BRL");
 * // ConfereError [CONFERE_TOO_MANY_DECIMALS]: value 0.30000000000000004 has more decimal places than BRL allows (2).
 * ```
 */
export function toMinor(
  value: number | string,
  currency: string,
  options: ToMinorOptions = {},
): number {
  const source: MoneySource = { value, currency, decimals: currencyDecimals(currency) };

  return toMinorUnits(parseValue(value, source, options.locale), source);
}
