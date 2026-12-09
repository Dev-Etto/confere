import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { HINTS } from "./hints.js";
import { quote } from "./quote.js";

const REQUIRED_TEXT = ["id", "source"] as const;
const OPTIONAL_TEXT = ["reference", "counterparty"] as const;

function invalidTxn(message: string): ConfereError {
  return new ConfereError(ErrorCode.InvalidTxn, { message, hint: HINTS.txnShape });
}

/** Checks that `txn` is an object with a non-empty `id` and `source`, and text or nothing in `reference` and `counterparty`. */
export function assertTxnShape(txn: unknown): asserts txn is Txn {
  if (typeof txn !== "object" || txn === null) {
    throw invalidTxn(HINTS.notAnObject(quote(txn)));
  }

  const fields = txn as Record<string, unknown>;
  const missing = REQUIRED_TEXT.find((field) => typeof fields[field] !== "string" || fields[field] === "");
  if (missing !== undefined) {
    throw invalidTxn(HINTS.notText(missing, quote(fields[missing]), quote(fields.id)));
  }

  const wrong = OPTIONAL_TEXT.find((field) => fields[field] !== undefined && typeof fields[field] !== "string");
  if (wrong !== undefined) {
    throw invalidTxn(HINTS.notOptionalText(wrong, quote(fields[wrong]), quote(fields.id)));
  }
}
