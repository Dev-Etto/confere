import type { Break, BreakType, ExplainedDifference, Match, Rejection, Txn, TxnRef } from "#model";
import { refOf } from "#model";
import type { RuleResult } from "./rule.js";

/**
 * Collects what a rule decides during one call to `match`: matches, breaks
 * and rejections. It keeps track of the transactions placed on each side, so
 * {@link RuleOutcome.result} passes the others on, in input order, and the
 * rule keeps its contract: every transaction ends up in exactly one place.
 *
 * Use it to write your own rule.
 *
 * @typeParam TLeft - Type of the original records on the left (internal) side.
 * @typeParam TRight - Type of the original records on the right (external) side.
 *
 * @example
 * ```ts
 * class SameIdRule extends Rule {
 *   readonly name = "same-id";
 *
 *   match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]) {
 *     const outcome = new RuleOutcome<TLeft, TRight>(this.name);
 *     const byId = new Map(right.map((txn) => [txn.id, txn]));
 *
 *     for (const txn of left) {
 *       const other = byId.get(txn.id);
 *       if (other === undefined) {
 *         outcome.reject(txn, "no transaction with the same id on the other side");
 *         continue;
 *       }
 *
 *       outcome.match([txn], [other], "same id");
 *     }
 *
 *     return outcome.result(left, right);
 *   }
 * }
 * ```
 */
export class RuleOutcome<TLeft = unknown, TRight = unknown> {
  /** Matches found so far. */
  readonly matches: Match<TLeft, TRight>[] = [];

  /** Breaks found so far. */
  readonly breaks: Break<TLeft, TRight>[] = [];

  /** Why candidates were discarded, for `explain()`. */
  readonly rejections: Rejection[] = [];

  readonly #rule: string;
  readonly #consumedLeft = new Set<Txn<unknown>>();
  readonly #consumedRight = new Set<Txn<unknown>>();

  /**
   * Starts an empty outcome.
   *
   * @param rule - The rule's name, recorded in its matches and rejections.
   */
  constructor(rule: string) {
    this.#rule = rule;
  }

  /**
   * Records a match and places its transactions.
   *
   * @param left - The left transactions of the match.
   * @param right - The right transactions of the match.
   * @param reason - Why they match, e.g. `"same id"`.
   * @param explainedDifference - The difference the rule accounted for, e.g. a fee.
   */
  match(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
    reason: string,
    explainedDifference?: ExplainedDifference,
  ): void {
    this.matches.push({
      left,
      right,
      rule: this.#rule,
      reason,
      ...(explainedDifference === undefined ? {} : { explainedDifference }),
    });
    this.consume(left, right);
  }

  /**
   * Records a break and places its transactions.
   *
   * @param type - The kind of break, e.g. `BreakType.Ambiguous`.
   * @param left - The left transactions of the break.
   * @param right - The right transactions of the break.
   * @param reason - Why it is a break.
   */
  diverge(type: BreakType, left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[], reason: string): void {
    this.breaks.push({ type, left, right, reason });
    this.consume(left, right);
  }

  /**
   * Records why the rule discarded a transaction, which is passed on to the next rule.
   *
   * @param txn - The discarded transaction.
   * @param reason - Why, e.g. `"no transaction with the same id on the other side"`.
   * @param candidate - The closest transaction on the other side, for a near miss.
   */
  reject(txn: Txn<unknown>, reason: string, candidate?: Txn<unknown> | TxnRef): void {
    this.rejections.push({
      rule: this.#rule,
      txn: refOf(txn),
      reason,
      ...(candidate === undefined ? {} : { candidate: refOf(candidate as Txn<unknown>) }),
    });
  }

  /**
   * Places transactions without recording a match or a break, for rules
   * that push to {@link RuleOutcome.matches} or {@link RuleOutcome.breaks} themselves.
   *
   * @param left - Left transactions to place.
   * @param right - Right transactions to place.
   */
  consume(left: readonly Txn<unknown>[], right: readonly Txn<unknown>[]): void {
    addAll(this.#consumedLeft, left);
    addAll(this.#consumedRight, right);
  }

  /**
   * Whether a transaction was already placed in a match or a break.
   *
   * @param txn - A transaction of either side.
   * @returns `true` once it was placed.
   */
  isPlaced(txn: Txn<unknown>): boolean {
    return this.#consumedLeft.has(txn) || this.#consumedRight.has(txn);
  }

  /**
   * The rule's result: what it decided, and the transactions it did not
   * place, in input order, for the next rule.
   *
   * @param left - The left transactions the rule received.
   * @param right - The right transactions the rule received.
   * @returns The result to return from `match`.
   */
  result(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    return {
      matches: this.matches,
      breaks: this.breaks,
      rejections: this.rejections,
      left: left.filter((txn) => !this.#consumedLeft.has(txn)),
      right: right.filter((txn) => !this.#consumedRight.has(txn)),
    };
  }
}

function addAll(set: Set<Txn<unknown>>, txns: readonly Txn<unknown>[]): void {
  for (const txn of txns) {
    set.add(txn);
  }
}
