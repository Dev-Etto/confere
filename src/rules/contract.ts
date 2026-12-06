import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import type { Rule, RuleResult } from "./rule.js";

const HINT =
  "Every transaction a rule receives must end up in exactly one of matches, breaks, left or right. " +
  "Track consumed transactions in a Set and filter the input with it.";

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
    message:
      `rule ${JSON.stringify(rule.name)} received ${received.length} transactions ` +
      `but returned ${placed.length} (${distinct.size} distinct).`,
    hint: HINT,
  });
}
