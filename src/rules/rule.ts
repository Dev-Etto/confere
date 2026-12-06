import type { Break, Match, Rejection, Txn } from "../model/index.js";

/**
 * What a rule returns after one pass over the transactions.
 *
 * Every transaction the rule received must end up in exactly one place:
 * in a match, in a break, or in the remaining `left` / `right` lists that are
 * handed to the next rule.
 *
 * @typeParam TLeft - Type of the original records on the left (internal) side.
 * @typeParam TRight - Type of the original records on the right (external) side.
 */
export interface RuleResult<TLeft = unknown, TRight = unknown> {
  /** Transactions the rule matched. */
  readonly matches: readonly Match<TLeft, TRight>[];

  /**
   * Transactions the rule recognized as divergent, e.g. `ambiguous` (more than
   * one candidate) or `amount_mismatch` (same reference, different amount).
   */
  readonly breaks: readonly Break<TLeft, TRight>[];

  /** Why candidates were discarded, for `explain()`. Does not consume transactions. */
  readonly rejections: readonly Rejection[];

  /** Left transactions the rule did not consume, passed on to the next rule. */
  readonly left: readonly Txn<TLeft>[];

  /** Right transactions the rule did not consume, passed on to the next rule. */
  readonly right: readonly Txn<TRight>[];
}

/**
 * A matching strategy (Strategy pattern).
 *
 * The reconciler runs rules in order, from the strongest to the weakest, and
 * each rule only receives what the previous one left. To write a rule, extend
 * this class and implement {@link Rule.name} and {@link Rule.match}.
 *
 * Every rule must be:
 * - **deterministic**: the same input always gives the same output, in the
 *   same order (no `Math.random()`, no `Date.now()`, no dependence on object
 *   key or `Set` insertion order of external data);
 * - **pure**: no state kept between calls and no mutation of the input lists
 *   or transactions;
 * - **honest**: it never guesses. When more than one candidate fits, the
 *   transactions become an `ambiguous` break instead of a match;
 * - **conservative**: every transaction it receives ends up in exactly one of
 *   `matches`, `breaks`, `left` or `right`.
 *
 * Rules should also record a {@link Rejection} for each candidate they
 * discard, so `explain()` can say why something did not match.
 *
 * @example
 * ```ts
 * class SameIdRule extends Rule {
 *   readonly name = "same-id";
 *
 *   match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]) {
 *     // ...index one side in a Map, walk the other once...
 *     return { matches, breaks: [], rejections: [], left: restLeft, right: restRight };
 *   }
 * }
 * ```
 */
export abstract class Rule {
  /** Name of the rule, recorded in matches, breaks and rejections (the audit trail). */
  abstract readonly name: string;

  /**
   * Runs one pass of the rule over the remaining transactions.
   *
   * @param left - Remaining transactions from the left (internal) side.
   * @param right - Remaining transactions from the right (external) side.
   * @returns What was matched, what diverged, why candidates were discarded
   * and what is left for the next rule.
   */
  abstract match<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): RuleResult<TLeft, TRight>;
}
