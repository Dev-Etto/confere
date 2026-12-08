import type { Match, Txn } from "#model";
import { REASONS } from "./reasons.js";
import type { PayoutTotals } from "./totals.js";

/** One credit paying many transactions; the fees, when there are any, are the explained difference. */
export function payoutMatch<TLeft, TRight>(
  rule: string,
  left: readonly Txn<TLeft>[],
  credit: Txn<TRight>,
  totals: PayoutTotals,
  reason: string,
): Match<TLeft, TRight> {
  const difference =
    totals.fees === 0 ? {} : { explainedDifference: { amount: totals.fees, reason: REASONS.difference } };

  return { left, right: [credit], rule, reason, ...difference };
}
