import { ConfereError, ErrorCode } from "#errors";
import { captured, outsideSafeRange, tooManyDecimals } from "./decimal.js";
import type { DecimalNumber, MoneySource } from "./decimal.js";
import { HINTS } from "./hints.js";

const PLAIN_DECIMAL = /^(?<sign>-?)(?<integer>\d+)(?:\.(?<fraction>\d+))?$/;
const MINUS = "-";
const NEGATIVE_EXPONENT = "e-";

/** `String` writes numbers below 1e-6 or from 1e21 in exponent notation: too precise or too large for any currency. */
function exponentError(text: string, source: MoneySource): ConfereError {
  return text.includes(NEGATIVE_EXPONENT) ? tooManyDecimals(source) : outsideSafeRange(source);
}

/**
 * Reads a number through its shortest round-trip text (`String(19.99)` is
 * `"19.99"`), so the digits are the ones the number was written with.
 */
export function parseNumber(value: number, source: MoneySource): DecimalNumber {
  if (!Number.isFinite(value)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: `value ${value} in ${source.currency} is not a finite number.`,
      hint: HINTS.finite,
    });
  }

  const text = String(value);
  const groups = PLAIN_DECIMAL.exec(text)?.groups;
  if (groups === undefined) {
    throw exponentError(text, source);
  }

  return {
    negative: captured(groups, "sign") === MINUS,
    integer: captured(groups, "integer"),
    fraction: captured(groups, "fraction"),
  };
}
