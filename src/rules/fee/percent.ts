import type { Fraction } from "./rounding.js";

/** Up to six decimal places, written plainly (no exponent), as `String()` prints them. */
const PERCENT_TEXT = /^(?<integer>\d+)(?:\.(?<fraction>\d{1,6}))?$/;
const PERCENT_BASE = 100n;
const DECIMAL_BASE = 10n;
const MAX_PERCENT = 100;

/**
 * Reads a percentage such as `3.99` as the exact fraction 399/10000, through
 * its decimal text, so `3.99` is never `3.9899999…`. `undefined` when it is
 * not a plain number from 0 to 100 with at most six decimals.
 */
export function percentToFraction(percent: number): Fraction | undefined {
  if (typeof percent !== "number") {
    return undefined;
  }

  const groups = PERCENT_TEXT.exec(String(percent))?.groups;
  if (groups === undefined || percent > MAX_PERCENT) {
    return undefined;
  }

  const fraction = groups.fraction ?? "";
  return {
    numerator: BigInt(`${groups.integer}${fraction}`),
    denominator: PERCENT_BASE * DECIMAL_BASE ** BigInt(fraction.length),
  };
}
