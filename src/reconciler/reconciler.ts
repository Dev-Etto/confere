import { EventEmitter } from "node:events";
import { dedupe, duplicateBreaks, resolveDuplicateFields } from "#dedupe";
import type { DuplicateOptions } from "#dedupe";
import type { Report, Txn } from "#model";
import { applyRules, Rule } from "#rules";
import { assertValidTxns } from "#validation";
import { missingBreaks } from "./classify.js";
import type { ReconcilerEvents } from "./events.js";
import { canonicalOrder } from "./order.js";
import { RunProgress } from "./run-progress.js";
import { buildSummary } from "./summary.js";

/**
 * Options of the {@link Reconciler}.
 */
export interface ReconcilerOptions {
  /** Matching rules, from the strongest to the weakest. At least one is required. */
  readonly rules: readonly Rule[];

  /** How duplicates are found within each source. See {@link DuplicateOptions}. */
  readonly duplicates?: DuplicateOptions;
}

function assertRules(rules: unknown): asserts rules is readonly Rule[] {
  const isValid =
    Array.isArray(rules) &&
    rules.length > 0 &&
    rules.every((rule) => rule instanceof Rule);

  if (!isValid) {
    throw new TypeError(
      'Reconciler: "rules" must be a non-empty array of Rule instances.',
    );
  }
}

/**
 * Reconciles two lists of transactions: the left (internal, e.g. your
 * database) against the right (external, e.g. a bank statement).
 *
 * Every run goes through the same steps:
 * 1. validate every transaction (`ConfereError` on bad data);
 * 2. sort each side by date, source and id;
 * 3. set duplicates within each source aside as `duplicate` breaks (the
 *    earliest copy goes on to matching);
 * 4. run the rules in order, each one on what the previous left;
 * 5. classify what is left: `missing_external` on the left,
 *    `missing_internal` on the right;
 * 6. build the {@link Report}.
 *
 * The configuration is validated and frozen in the constructor, and `run`
 * keeps no state between calls. The report is deterministic: the same
 * transactions give the same report, in any input order.
 *
 * It is an `EventEmitter` (see {@link ReconcilerEvent}): during `run` it
 * emits `match` and `break` as each stage finds them, then `progress` once
 * per stage, so large batches can be logged or monitored. Events are
 * synchronous. A listener that throws stops the run with its error: no
 * report is returned, and the reconciler stays ready for the next run.
 *
 * @example
 * ```ts
 * const reconciler = new Reconciler({
 *   rules: [new ReferenceRule(), new AmountDateRule({ toleranceDays: 2 })],
 * });
 *
 * const report = reconciler.run(payments, statement);
 * console.log(report.summary);
 * ```
 *
 * @example
 * ```ts
 * reconciler.on(ReconcilerEvent.Progress, ({ completed, total }) => {
 *   console.log(`${completed}/${total}`);
 * });
 * ```
 */
export class Reconciler extends EventEmitter<ReconcilerEvents> {
  readonly #rules: readonly Rule[];
  readonly #duplicates: DuplicateOptions;

  /** Throws a `TypeError` if `rules` is empty or `duplicates` is invalid. */
  constructor(options: ReconcilerOptions) {
    super();

    const { rules, duplicates = {} } = options;
    assertRules(rules);

    this.#rules = Object.freeze([...rules]);
    this.#duplicates = Object.freeze({
      fields: Object.freeze([...resolveDuplicateFields(duplicates)]),
    });
  }

  /** The rules, in the order they run. */
  get rules(): readonly Rule[] {
    return this.#rules;
  }

  /** How duplicates are found within each source. */
  get duplicates(): DuplicateOptions {
    return this.#duplicates;
  }

  /**
   * Reconciles `left` (internal) against `right` (external).
   *
   * Throws a `ConfereError` if a transaction is invalid, or if a rule breaks
   * its contract (`CONFERE_RULE_CONTRACT`).
   */
  run<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): Report<TLeft, TRight> {
    assertValidTxns(left);
    assertValidTxns(right);

    const progress = new RunProgress(this, this.#rules.length);

    const uniqueLeft = dedupe(canonicalOrder(left), this.#duplicates);
    const uniqueRight = dedupe(canonicalOrder(right), this.#duplicates);
    const duplicates = duplicateBreaks(uniqueLeft.duplicates, uniqueRight.duplicates);
    progress.deduped(duplicates);

    const ruled = applyRules(this.#rules, uniqueLeft.unique, uniqueRight.unique, (rule, result) =>
      progress.ruled(rule.name, result.matches, result.breaks),
    );

    const missing = missingBreaks(ruled.left, ruled.right);
    progress.classified(missing);

    const breaks = [...duplicates, ...ruled.breaks, ...missing];

    return {
      matches: ruled.matches,
      breaks,
      rejections: ruled.rejections,
      summary: buildSummary(ruled.matches, breaks),
    };
  }
}
