import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { HINTS } from "./hints.js";
import type { Rule, RuleResult } from "./rule.js";

const LEFT = "left";
const RIGHT = "right";

/** Removes each placed transaction from what the side received; `false` if one was not there (repeated, invented or from the other side). */
function takeAll(remaining: Set<Txn<unknown>>, placed: readonly Txn<unknown>[]): boolean {
  return placed.every((txn) => remaining.delete(txn));
}

function placedSide(remaining: Set<Txn<unknown>>, result: RuleResult<unknown, unknown>, side: typeof LEFT | typeof RIGHT): boolean {
  const groups = [...result.matches, ...result.breaks];
  return groups.every((group) => takeAll(remaining, group[side])) && takeAll(remaining, result[side]) && remaining.size === 0;
}

/**
 * Throws `CONFERE_RULE_CONTRACT` unless the rule placed each received
 * transaction exactly once, and on its own side.
 */
export function assertConserved(
  rule: Rule,
  left: readonly Txn<unknown>[],
  right: readonly Txn<unknown>[],
  result: RuleResult<unknown, unknown>,
): void {
  const side = [
    [LEFT, new Set(left)],
    [RIGHT, new Set(right)],
  ] as const;
  const broken = side.find(([name, remaining]) => !placedSide(remaining, result, name));
  if (broken === undefined) {
    return;
  }

  throw new ConfereError(ErrorCode.RuleContract, {
    message: HINTS.contractBroken(rule.name, broken[0]),
    hint: HINTS.contract,
  });
}
