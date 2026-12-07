import { ConfereError, ErrorCode } from "#errors";
import { quote } from "#validation";
import { HINTS } from "./hints.js";

/** A decimal kept as digit strings, so it never goes through float arithmetic. */
export interface DecimalNumber {
  readonly negative: boolean;
  readonly integer: string;
  readonly fraction: string;
}

/** The value being converted, for error messages. */
export interface MoneySource {
  readonly value: unknown;
  readonly currency: string;
  readonly decimals: number;
}

const TRAILING_ZEROS = /0+$/;
const ZERO_DIGIT = "0";

/** A named group that did not take part in the match reads as empty text. */
export function captured(
  groups: Readonly<Record<string, string | undefined>>,
  name: string,
): string {
  return groups[name] ?? "";
}

/** Raised instead of rounding, which would silently change the amount. */
export function tooManyDecimals(source: MoneySource): ConfereError {
  return new ConfereError(ErrorCode.TooManyDecimals, {
    message:
      `value ${quote(source.value)} has more decimal places than ${source.currency} ` +
      `allows (${source.decimals}).`,
    hint: HINTS.tooManyDecimals,
  });
}

/** Beyond `Number.MAX_SAFE_INTEGER` the digits would no longer be exact. */
export function outsideSafeRange(source: MoneySource): ConfereError {
  return new ConfereError(ErrorCode.UnsafeAmount, {
    message: `value ${quote(source.value)} in ${source.currency} is outside the safe integer range of minor units.`,
    hint: HINTS.safeRange,
  });
}

/** Pads the fraction to the currency's decimals and reads the digits as one integer; `0 - magnitude` turns `-0` into `0`. */
export function toMinorUnits(decimal: DecimalNumber, source: MoneySource): number {
  const fraction = decimal.fraction.replace(TRAILING_ZEROS, "");
  if (fraction.length > source.decimals) {
    throw tooManyDecimals(source);
  }

  const magnitude = Number(decimal.integer + fraction.padEnd(source.decimals, ZERO_DIGIT));
  if (!Number.isSafeInteger(magnitude)) {
    throw outsideSafeRange(source);
  }

  return decimal.negative ? 0 - magnitude : magnitude;
}
