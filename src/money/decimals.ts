import { assertCurrency } from "#validation";

const DEFAULT_DECIMALS = 2;
const NO_DECIMALS = 0;
const THREE_DECIMALS = 3;
const FOUR_DECIMALS = 4;

/** ISO 4217 minor units that differ from the default; taken from ISO rather than `Intl`, whose CLDR data differs for some codes. */
const DECIMAL_EXCEPTIONS: ReadonlyMap<string, number> = new Map([
  ["BIF", NO_DECIMALS],
  ["CLP", NO_DECIMALS],
  ["DJF", NO_DECIMALS],
  ["GNF", NO_DECIMALS],
  ["ISK", NO_DECIMALS],
  ["JPY", NO_DECIMALS],
  ["KMF", NO_DECIMALS],
  ["KRW", NO_DECIMALS],
  ["PYG", NO_DECIMALS],
  ["RWF", NO_DECIMALS],
  ["UGX", NO_DECIMALS],
  ["VND", NO_DECIMALS],
  ["VUV", NO_DECIMALS],
  ["XAF", NO_DECIMALS],
  ["XOF", NO_DECIMALS],
  ["XPF", NO_DECIMALS],
  ["BHD", THREE_DECIMALS],
  ["IQD", THREE_DECIMALS],
  ["JOD", THREE_DECIMALS],
  ["KWD", THREE_DECIMALS],
  ["LYD", THREE_DECIMALS],
  ["OMR", THREE_DECIMALS],
  ["TND", THREE_DECIMALS],
  ["CLF", FOUR_DECIMALS],
  ["UYW", FOUR_DECIMALS],
]);

/**
 * Returns how many decimal places a currency has, per ISO 4217.
 *
 * Most currencies have 2 (cents). The exceptions include JPY and KRW (0),
 * BHD and KWD (3) and CLF (4). Any well-formed code not in the exception
 * list gets 2.
 *
 * @param currency - Three-letter ISO 4217 code in uppercase, e.g. `"BRL"`.
 * @returns The number of decimal places: `1` major unit is `10 ** decimals` minor units.
 * @throws {@link ConfereError} with code `CONFERE_INVALID_CURRENCY` if
 * `currency` is not three uppercase letters.
 *
 * @example
 * ```ts
 * currencyDecimals("BRL"); // 2
 * currencyDecimals("JPY"); // 0
 * currencyDecimals("BHD"); // 3
 * ```
 */
export function currencyDecimals(currency: string): number {
  assertCurrency(currency);

  return DECIMAL_EXCEPTIONS.get(currency) ?? DEFAULT_DECIMALS;
}
