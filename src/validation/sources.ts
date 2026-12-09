import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { HINTS } from "./hints.js";
import { quote } from "./quote.js";

/**
 * Throws `CONFERE_SHARED_SOURCE` when a source appears on both sides: each
 * side is a different origin (your system, the bank), and a shared source
 * would make transactions and their explanations indistinguishable.
 */
export function assertSeparateSources(left: readonly Txn<unknown>[], right: readonly Txn<unknown>[]): void {
  const leftSources = new Set(left.map((txn) => txn.source));
  const shared = right.find((txn) => leftSources.has(txn.source));
  if (shared === undefined) {
    return;
  }

  throw new ConfereError(ErrorCode.SharedSource, {
    message: HINTS.sharedSource(quote(shared.source)),
    hint: HINTS.sharedSourceHint,
  });
}
