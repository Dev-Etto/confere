import type { TxnRef } from "./rejection.js";
import type { Txn } from "./txn.js";

/** Points to a transaction without copying it. */
export function refOf(txn: Txn<unknown>): TxnRef {
  return { source: txn.source, id: txn.id };
}
