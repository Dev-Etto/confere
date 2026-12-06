import type { Txn } from "../model/index.js";
import type { Rule, RuleResult } from "./rule.js";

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

/** Runs the rules in order, each one receiving only what the previous left. */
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
