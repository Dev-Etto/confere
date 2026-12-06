import type { Txn } from "../model/index.js";
import type { Rule, RuleResult } from "./rule.js";

/**
 * Adds the output of one rule to what previous rules produced.
 *
 * @param acc - What previous rules produced.
 * @param next - The output of the current rule.
 * @returns Accumulated matches, breaks and rejections, plus the current rule's leftovers.
 */
function accumulate<TLeft, TRight>(
  acc: RuleResult<TLeft, TRight>,
  next: RuleResult<TLeft, TRight>,
): RuleResult<TLeft, TRight> {
  return {
    matches: acc.matches.concat(next.matches),
    breaks: acc.breaks.concat(next.breaks),
    rejections: acc.rejections.concat(next.rejections),
    left: next.left,
    right: next.right,
  };
}

/**
 * Runs the rules in order. Each rule receives only the transactions the
 * previous one left; matches, breaks and rejections are accumulated.
 *
 * @param rules - The rules, from the strongest to the weakest.
 * @param left - Transactions from the left (internal) side.
 * @param right - Transactions from the right (external) side.
 * @returns Everything the rules produced, plus what no rule consumed.
 */
export function applyRules<TLeft, TRight>(
  rules: readonly Rule[],
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): RuleResult<TLeft, TRight> {
  const initial: RuleResult<TLeft, TRight> = {
    matches: [],
    breaks: [],
    rejections: [],
    left,
    right,
  };

  return rules.reduce(
    (acc, rule) => accumulate(acc, rule.match(acc.left, acc.right)),
    initial,
  );
}
