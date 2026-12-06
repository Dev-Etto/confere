import { type Txn, BreakType } from "#model";
import { consume, createOutcome, refOf, toRuleResult } from "../outcome.js";
import type { Outcome } from "../outcome.js";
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
      throw new TypeError(
        `ReferenceRule: "normalize" must be a boolean, got ${typeof normalize}.`,
      );
    }

    this.#normalize = normalize;
  }

  /** Whether references are trimmed and uppercased before comparing. */
  get normalize(): boolean {
    return this.#normalize;
  }

  /** Matches the transactions by `currency + reference`. */
  match<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): RuleResult<TLeft, TRight> {
    const outcome = createOutcome<TLeft, TRight>();

    for (const group of this.#groupByReference(left, right).values()) {
      this.#resolve(group, outcome);
    }

    return toRuleResult(outcome, left, right);
  }

  /** An empty reference (also after normalization) counts as no reference. */
  #referenceOf(txn: Txn<unknown>): string | undefined {
    const reference = this.#normalize
      ? txn.reference?.trim().toUpperCase()
      : txn.reference;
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

  #resolve<TLeft, TRight>(
    group: Group<TLeft, TRight>,
    outcome: Outcome<TLeft, TRight>,
  ): void {
    const [leftTxn] = group.left;
    const [rightTxn] = group.right;

    if (leftTxn === undefined || rightTxn === undefined) {
      this.#rejectNotFound(group, outcome);
      return;
    }

    consume(outcome, [...group.left, ...group.right]);

    if (!isOneToOne(group)) {
      outcome.breaks.push({
        type: BreakType.Ambiguous,
        left: group.left,
        right: group.right,
        reason: REASONS.ambiguous(
          group.reference,
          group.left.length,
          group.right.length,
        ),
      });
      return;
    }

    if (leftTxn.amount !== rightTxn.amount) {
      outcome.breaks.push({
        type: BreakType.AmountMismatch,
        left: group.left,
        right: group.right,
        reason: REASONS.amountMismatch(
          group.reference,
          leftTxn.amount,
          rightTxn.amount,
          leftTxn.currency,
        ),
      });
      return;
    }

    outcome.matches.push({
      left: group.left,
      right: group.right,
      rule: this.name,
      reason: REASONS.matched(group.reference),
    });
  }

  #rejectNotFound(
    group: Group<unknown, unknown>,
    outcome: Outcome<unknown, unknown>,
  ): void {
    for (const txn of [...group.left, ...group.right]) {
      outcome.rejections.push({
        rule: this.name,
        txn: refOf(txn),
        reason: REASONS.notFound(group.reference),
      });
    }
  }
}
