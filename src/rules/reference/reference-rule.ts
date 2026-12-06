import { BreakType } from "../../model/index.js";
import type { Break, Match, Rejection, Txn } from "../../model/index.js";
import { Rule } from "../rule.js";
import type { RuleResult } from "../rule.js";
import { REASONS } from "./reasons.js";

/**
 * Options of the {@link ReferenceRule}.
 */
export interface ReferenceRuleOptions {
  /**
   * Normalize references before comparing them: trim spaces and convert to
   * uppercase, so `" e123 "` matches `"E123"`. Default: `false`.
   */
  readonly normalize?: boolean;
}

interface Group<TLeft, TRight> {
  readonly reference: string;
  readonly left: Txn<TLeft>[];
  readonly right: Txn<TRight>[];
}

function isOneToOne(group: Group<unknown, unknown>): boolean {
  return group.left.length === 1 && group.right.length === 1;
}

/** Currencies are always three letters, so `currency:reference` never collides. */
function groupKey(currency: string, reference: string): string {
  return `${currency}:${reference}`;
}

interface Collected<TLeft, TRight> {
  readonly matches: Match<TLeft, TRight>[];
  readonly breaks: Break<TLeft, TRight>[];
  readonly rejections: Rejection[];
  readonly consumed: Set<Txn<unknown>>;
}

/**
 * Matches transactions that share the same `reference` (e.g. a Pix `txid`,
 * a boleto's "nosso número" or a PSP payment id) and the same currency.
 *
 * Usually the strongest rule, so it should run first. For each
 * `currency + reference`:
 * - one transaction on each side, same amount → match;
 * - one transaction on each side, different amounts → `amount_mismatch` break;
 * - more than one on either side, with both sides present → `ambiguous` break
 *   (the rule never guesses which ones go together);
 * - present on one side only → passed on to the next rule, with a rejection
 *   saying the reference was not found.
 *
 * Transactions without a reference are passed on untouched. Runs in O(n):
 * both sides are indexed in a single `Map`, never compared all against all.
 *
 * @example
 * ```ts
 * const rule = new ReferenceRule({ normalize: true });
 * ```
 */
export class ReferenceRule extends Rule {
  readonly name = "reference";

  readonly #normalize: boolean;

  /** Throws a `TypeError` if `normalize` is not a boolean. */
  constructor(options: ReferenceRuleOptions = {}) {
    super();

    const { normalize = false } = options;
    if (typeof normalize !== "boolean") {
      throw new TypeError(`ReferenceRule: "normalize" must be a boolean, got ${typeof normalize}.`);
    }

    this.#normalize = normalize;
  }

  /** Whether references are trimmed and uppercased before comparing. */
  get normalize(): boolean {
    return this.#normalize;
  }

  /** Matches the transactions by `currency + reference`. */
  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const groups = this.#groupByReference(left, right);
    const collected: Collected<TLeft, TRight> = { matches: [], breaks: [], rejections: [], consumed: new Set() };

    for (const group of groups.values()) {
      this.#resolve(group, collected);
    }

    return {
      matches: collected.matches,
      breaks: collected.breaks,
      rejections: collected.rejections,
      left: left.filter((txn) => !collected.consumed.has(txn)),
      right: right.filter((txn) => !collected.consumed.has(txn)),
    };
  }

  /** An empty reference (also after normalization) counts as no reference. */
  #referenceOf(txn: Txn<unknown>): string | undefined {
    const reference = this.#normalize ? txn.reference?.trim().toUpperCase() : txn.reference;
    return reference === "" ? undefined : reference;
  }

  #groupByReference<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): Map<string, Group<TLeft, TRight>> {
    const groups = new Map<string, Group<TLeft, TRight>>();

    for (const txn of left) {
      this.#groupFor(groups, txn)?.left.push(txn);
    }

    for (const txn of right) {
      this.#groupFor(groups, txn)?.right.push(txn);
    }

    return groups;
  }

  #groupFor<TLeft, TRight>(
    groups: Map<string, Group<TLeft, TRight>>,
    txn: Txn<unknown>,
  ): Group<TLeft, TRight> | undefined {
    const reference = this.#referenceOf(txn);
    if (reference === undefined) {
      return undefined;
    }

    const key = groupKey(txn.currency, reference);
    const existing = groups.get(key);
    if (existing !== undefined) {
      return existing;
    }

    const group: Group<TLeft, TRight> = { reference, left: [], right: [] };
    groups.set(key, group);
    return group;
  }

  #resolve<TLeft, TRight>(group: Group<TLeft, TRight>, collected: Collected<TLeft, TRight>): void {
    const [leftTxn] = group.left;
    const [rightTxn] = group.right;

    if (leftTxn === undefined || rightTxn === undefined) {
      this.#rejectNotFound(group, collected);
      return;
    }

    if (!isOneToOne(group)) {
      this.#consume(group, collected);
      collected.breaks.push({
        type: BreakType.Ambiguous,
        left: group.left,
        right: group.right,
        reason: REASONS.ambiguous(group.reference, group.left.length, group.right.length),
      });
      return;
    }

    this.#consume(group, collected);

    if (leftTxn.amount !== rightTxn.amount) {
      collected.breaks.push({
        type: BreakType.AmountMismatch,
        left: group.left,
        right: group.right,
        reason: REASONS.amountMismatch(group.reference, leftTxn.amount, rightTxn.amount, leftTxn.currency),
      });
      return;
    }

    collected.matches.push({
      left: group.left,
      right: group.right,
      rule: this.name,
      reason: REASONS.matched(group.reference),
    });
  }

  #consume(group: Group<unknown, unknown>, collected: Collected<unknown, unknown>): void {
    for (const txn of [...group.left, ...group.right]) {
      collected.consumed.add(txn);
    }
  }

  #rejectNotFound(group: Group<unknown, unknown>, collected: Collected<unknown, unknown>): void {
    for (const txn of [...group.left, ...group.right]) {
      collected.rejections.push({
        rule: this.name,
        txn: { source: txn.source, id: txn.id },
        reason: REASONS.notFound(group.reference),
      });
    }
  }
}
