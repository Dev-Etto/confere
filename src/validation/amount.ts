import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import { quote } from "./quote.js";

/** Checks that an amount is a safe integer; `where` names its origin in messages, e.g. ` (txn "pay_123")`. */
export function assertAmount(amount: unknown, where = ""): asserts amount is number {
  if (typeof amount !== "number") {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: `amount ${quote(amount)}${where} is a ${typeof amount}, not a number.`,
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isFinite(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: `amount ${amount}${where} is not a finite number.`,
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isInteger(amount)) {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: `amount ${amount}${where} is not an integer.`,
      hint: HINTS.minorUnits,
    });
  }

  if (!Number.isSafeInteger(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: `amount ${amount}${where} is outside the safe integer range.`,
      hint: HINTS.safeRange,
    });
  }
}
