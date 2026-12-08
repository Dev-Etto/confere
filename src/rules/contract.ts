import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { HINTS } from "./hints.js";
import type { Rule, RuleResult } from "./rule.js";

function placedTxns(result: RuleResult<unknown, unknown>): Txn<unknown>[] {
  const groups = [...result.matches, ...result.breaks];
  return groups
    .flatMap((group) => [...group.left, ...group.right])
    .concat(result.left, result.right);
}

/** Throws `CONFERE_RULE_CONTRACT` unless the rule placed each received transaction exactly once. */
export function assertConserved(
  rule: Rule,
  received: readonly Txn<unknown>[],
  result: RuleResult<unknown, unknown>,
): void {
  const placed = placedTxns(result);
  const distinct = new Set(placed);
  const isConserved =
    placed.length === received.length &&
    distinct.size === received.length &&
    received.every((txn) => distinct.has(txn));

  if (isConserved) {
    return;
  }

  throw new ConfereError(ErrorCode.RuleContract, {
    message: HINTS.contractBroken(rule.name, received.length, placed.length, distinct.size),
    hint: HINTS.contract,
  });
}
