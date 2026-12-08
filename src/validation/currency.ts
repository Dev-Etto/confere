import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import { nowhere } from "./nowhere.js";
import { quote } from "./quote.js";

const CURRENCY_FORMAT = /^[A-Z]{3}$/;

/** Checks that a currency is an ISO 4217 code; `where` names its origin in messages and runs only on failure. */
export function assertCurrency(currency: unknown, where: () => string = nowhere): asserts currency is string {
  if (typeof currency === "string" && CURRENCY_FORMAT.test(currency)) {
    return;
  }

  throw new ConfereError(ErrorCode.InvalidCurrency, {
    message: HINTS.invalidCurrency(quote(currency), where()),
    hint: HINTS.currency,
  });
}
