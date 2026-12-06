import { BreakType } from "#model";
import type { Break, Match, Summary } from "#model";

function zeroPerType(): Record<BreakType, number> {
  const entries = Object.values(BreakType).map((type) => [type, 0] as const);
  return Object.fromEntries(entries) as Record<BreakType, number>;
}

/**
 * Totals of a reconciliation. `unexplained` is, per currency, the sum of the
 * absolute amounts of every transaction left in a break.
 */
export function buildSummary(
  matches: readonly Match<unknown, unknown>[],
  breaks: readonly Break<unknown, unknown>[],
): Summary {
  const breaksByType = zeroPerType();
  const unexplained: Record<string, number> = {};

  for (const brk of breaks) {
    breaksByType[brk.type] += 1;
  }

  for (const txn of breaks.flatMap((brk) => [...brk.left, ...brk.right])) {
    unexplained[txn.currency] =
      (unexplained[txn.currency] ?? 0) + Math.abs(txn.amount);
  }

  return {
    matches: matches.length,
    breaks: breaks.length,
    breaksByType,
    unexplained,
  };
}
