import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import { nowhere } from "./nowhere.js";
import { quote } from "./quote.js";

/** Checks that an amount is a safe integer; `where` names its origin in messages, e.g. ` (txn "pay_123")`, and runs only on failure. */
export function assertAmount(amount: unknown, where: () => string = nowhere): asserts amount is number {
  if (typeof amount !== "number") {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: HINTS.notANumber(quote(amount), where(), typeof amount),
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isFinite(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: HINTS.notFinite(amount, where()),
      hint: HINTS.parseAmount,
    });
  }

  if (!Number.isInteger(amount)) {
    throw new ConfereError(ErrorCode.FloatAmount, {
      message: HINTS.notInteger(amount, where()),
      hint: HINTS.minorUnits,
    });
  }

  if (!Number.isSafeInteger(amount)) {
    throw new ConfereError(ErrorCode.UnsafeAmount, {
      message: HINTS.notSafe(amount, where()),
      hint: HINTS.safeRange,
    });
  }
}
