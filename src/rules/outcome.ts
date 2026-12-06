import type { Break, Match, Rejection, Txn, TxnRef } from "../model/index.js";
import type { RuleResult } from "./rule.js";

/** What a rule collects during one call to `match`. */
export interface Outcome<TLeft, TRight> {
  readonly matches: Match<TLeft, TRight>[];
  readonly breaks: Break<TLeft, TRight>[];
  readonly rejections: Rejection[];
  readonly consumed: Set<Txn<unknown>>;
}

/** Starts an empty outcome. */
export function createOutcome<TLeft, TRight>(): Outcome<TLeft, TRight> {
  return { matches: [], breaks: [], rejections: [], consumed: new Set() };
}

/** Marks transactions as placed in a match or a break, so they are not passed on. */
export function consume(
  outcome: Outcome<unknown, unknown>,
  txns: readonly Txn<unknown>[],
): void {
  for (const txn of txns) {
    outcome.consumed.add(txn);
  }
}

/** Builds the rule result; transactions not consumed are passed on in their input order. */
export function toRuleResult<TLeft, TRight>(
  outcome: Outcome<TLeft, TRight>,
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): RuleResult<TLeft, TRight> {
  return {
    matches: outcome.matches,
    breaks: outcome.breaks,
    rejections: outcome.rejections,
    left: left.filter((txn) => !outcome.consumed.has(txn)),
    right: right.filter((txn) => !outcome.consumed.has(txn)),
  };
}

/** Points to a transaction without copying it. */
export function refOf(txn: Txn<unknown>): TxnRef {
  return { source: txn.source, id: txn.id };
}
