import type { Txn } from "#model";
import { assertConserved } from "./contract.js";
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

/** Called after each rule, once its result passed the contract check. */
export type OnRuleDone = (rule: Rule, result: RuleResult<unknown, unknown>) => void;

function runRule<TLeft, TRight>(
  rule: Rule,
  acc: RuleResult<TLeft, TRight>,
  onRuleDone: OnRuleDone,
): RuleResult<TLeft, TRight> {
  const next = rule.match(acc.left, acc.right);
  assertConserved(rule, [...acc.left, ...acc.right], next);
  onRuleDone(rule, next);
  return next;
}

const IGNORE: OnRuleDone = () => undefined;

/**
 * Runs the rules in order, each one receiving only what the previous left.
 * Throws `CONFERE_RULE_CONTRACT` if a rule does not place every transaction exactly once.
 */
export function applyRules<TLeft, TRight>(
  rules: readonly Rule[],
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
  onRuleDone: OnRuleDone = IGNORE,
): RuleResult<TLeft, TRight> {
  const initial: RuleResult<TLeft, TRight> = {
    matches: [],
    breaks: [],
    rejections: [],
    left,
    right,
  };

  return rules.reduce(
    (acc, rule) => accumulate(acc, runRule(rule, acc, onRuleDone)),
    initial,
  );
}
