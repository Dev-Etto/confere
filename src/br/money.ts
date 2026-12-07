import { formatMoney as formatAnyMoney, toMinor as toAnyMinor } from "#money";
import type { ToMinorOptions } from "#money";

const BRL = "BRL";
const PT_BR = "pt-BR";

/**
 * `toMinor` with Brazilian defaults: currency `BRL` and `pt-BR` text, so
 * `"R$ 1.234,56"` and `"1.234"` (one thousand two hundred and thirty-four
 * reais) read the Brazilian way.
 *
 * @example
 * ```ts
 * toMinor("R$ 1.234,56"); // 123456
 * toMinor("1.234"); // 123400
 * ```
 */
export function toMinor(value: number | string, currency = BRL, options: ToMinorOptions = { locale: PT_BR }): number {
  return toAnyMinor(value, currency, options);
}

/**
 * `formatMoney` with Brazilian defaults: currency `BRL` and locale `pt-BR`.
 *
 * @example
 * ```ts
 * formatMoney(123456); // "R$ 1.234,56"
 * ```
 */
export function formatMoney(minor: number, currency = BRL, locale = PT_BR): string {
  return formatAnyMoney(minor, currency, locale);
}
