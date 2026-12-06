import { BreakType } from "#model";
import type { Break, Txn } from "#model";
import { REASONS } from "./reasons.js";

/** What no rule consumed: left leftovers are `missing_external`, right leftovers `missing_internal`. */
export function missingBreaks<TLeft, TRight>(
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): Break<TLeft, TRight>[] {
  const external = left.map((txn) => ({
    type: BreakType.MissingExternal,
    left: [txn],
    right: [],
    reason: REASONS.missingExternal,
  }));
  const internal = right.map((txn) => ({
    type: BreakType.MissingInternal,
    left: [],
    right: [txn],
    reason: REASONS.missingInternal,
  }));

  return [...external, ...internal];
}
