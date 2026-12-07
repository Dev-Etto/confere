import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import { quote } from "./quote.js";

const CURRENCY_FORMAT = /^[A-Z]{3}$/;

/** Checks that a currency is an ISO 4217 code; `where` names its origin in messages, e.g. ` (txn "pay_123")`. */
export function assertCurrency(currency: unknown, where = ""): asserts currency is string {
  if (typeof currency === "string" && CURRENCY_FORMAT.test(currency)) {
    return;
  }

  throw new ConfereError(ErrorCode.InvalidCurrency, {
    message: `currency ${quote(currency)}${where} is not a valid ISO 4217 code.`,
    hint: HINTS.currency,
  });
}
