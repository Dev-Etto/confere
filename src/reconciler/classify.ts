import { BreakType } from "#model";
import type { Break, Txn } from "#model";
import { REASONS } from "./reasons.js";
import type { SettlementTerm } from "./settlement.js";

function externalBreak<TLeft, TRight>(txn: Txn<TLeft>, term: SettlementTerm | undefined): Break<TLeft, TRight> {
  if (term === undefined) {
    return { type: BreakType.MissingExternal, left: [txn], right: [], reason: REASONS.missingExternal };
  }

  const expectedSettlement = term.expectedDate(txn);
  if (term.isPending(expectedSettlement)) {
    return {
      type: BreakType.PendingSettlement,
      left: [txn],
      right: [],
      reason: REASONS.pendingSettlement(expectedSettlement, term.days, term.asOf),
      expectedSettlement,
    };
  }

  return {
    type: BreakType.MissingExternal,
    left: [txn],
    right: [],
    reason: REASONS.overdue(expectedSettlement, term.days, term.asOf),
    expectedSettlement,
  };
}

/**
 * What no rule consumed. Left leftovers are `missing_external`, or
 * `pending_settlement` while still within the settlement term; right
 * leftovers are `missing_internal`.
 */
export function missingBreaks<TLeft, TRight>(
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
  term?: SettlementTerm,
): Break<TLeft, TRight>[] {
  const external = left.map((txn) => externalBreak<TLeft, TRight>(txn, term));
  const internal = right.map((txn) => ({
    type: BreakType.MissingInternal,
    left: [],
    right: [txn],
    reason: REASONS.missingInternal,
  }));

  return [...external, ...internal];
}
