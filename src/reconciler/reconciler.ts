import { assertLocale, withLocale } from "#i18n";
import type { Locale } from "#i18n";
import { EventEmitter } from "node:events";
import { dedupe, duplicateBreaks, resolveDuplicateFields } from "#dedupe";
import type { DuplicateOptions } from "#dedupe";
import type { Report, Txn } from "#model";
import { applyRules } from "#rules";
import type { Rule } from "#rules";
import { assertSeparateSources, assertValidTxns } from "#validation";
import { missingBreaks } from "./classify.js";
import type { ReconcilerEvents } from "./events.js";
import { canonicalOrder } from "./order.js";
import { REASONS } from "./reasons.js";
import { RunProgress } from "./run-progress.js";
import { assertAsOf, assertSettlement, SettlementTerm } from "./settlement.js";
import type { SettlementOptions } from "#calendars";
import type { RunOptions } from "./settlement.js";
import { buildSummary } from "./summary.js";

/**
 * Options of the {@link Reconciler}.
 */
export interface ReconcilerOptions {
  /** Matching rules, from the strongest to the weakest. At least one is required. */
  readonly rules: readonly Rule[];

  /** How duplicates are found within each source. See {@link DuplicateOptions}. */
  readonly duplicates?: DuplicateOptions;

  /**
   * Settlement term (D+N) of the internal transactions. With it, an
   * internal transaction with no match that is still within its term is
   * `pending_settlement` instead of `missing_external`. Each run then needs
   * the reference date `asOf`. See {@link SettlementOptions}.
   */
  readonly settlement?: SettlementOptions;

  /** Language of the reasons in the reports and of the errors of a run. Default: the one set by `setLocale`. */
  readonly locale?: Locale;
}

/** By shape, not `instanceof`: a rule from another copy of confere (ESM and CommonJS) or a plain object works too. */
function isRule(rule: unknown): rule is Rule {
  const candidate = rule as Partial<Rule> | null;
  return typeof candidate?.name === "string" && candidate.name !== "" && typeof candidate.match === "function";
}

function assertRules(rules: unknown): asserts rules is readonly Rule[] {
  const isValid = Array.isArray(rules) && rules.length > 0 && rules.every(isRule);

  if (!isValid) {
    throw new TypeError(REASONS.invalidRules);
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
 * 5. classify what is left: `missing_external` on the left (or
 *    `pending_settlement` while within the settlement term), and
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
 * const reconciler = new Reconciler({
 *   rules: defaultRules(),
 *   settlement: { calendar: calendars.br(), days: 2 },
 * });
 *
 * const report = reconciler.run(payments, statement, { asOf: "2026-12-07" });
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
  readonly #settlement: SettlementOptions | undefined;
  readonly #locale: Locale | undefined;

  /** Throws a `TypeError` if `rules` is empty or has something that is not a rule, or if `duplicates`, `settlement` or `locale` is invalid. */
  constructor(options: ReconcilerOptions) {
    super();

    const { rules, duplicates = {}, settlement, locale } = options;
    assertRules(rules);
    assertSettlement(settlement);
    if (locale !== undefined) {
      assertLocale(locale);
    }

    this.#rules = Object.freeze([...rules]);
    this.#duplicates = Object.freeze({
      fields: Object.freeze([...resolveDuplicateFields(duplicates)]),
    });
    this.#settlement = settlement && Object.freeze({ calendar: settlement.calendar, days: settlement.days });
    this.#locale = locale;
  }

  /** The language of the reasons and errors of a run, when it is fixed. */
  get locale(): Locale | undefined {
    return this.#locale;
  }

  /** The rules, in the order they run. */
  get rules(): readonly Rule[] {
    return this.#rules;
  }

  /** How duplicates are found within each source. */
  get duplicates(): DuplicateOptions {
    return this.#duplicates;
  }

  /** The settlement term, when there is one. */
  get settlement(): SettlementOptions | undefined {
    return this.#settlement;
  }

  /**
   * Reconciles `left` (internal) against `right` (external).
   *
   * With a settlement term, pass the reference date `asOf` in `options`.
   *
   * @param left - The internal transactions, e.g. from your database.
   * @param right - The external transactions, e.g. from a bank statement.
   * @param options - The reference date `asOf`, required with a settlement term.
   * @returns The report: matches, breaks, rejections and summary. The same input always gives the same report.
   * @throws {@link ConfereError} if a transaction is invalid, or a rule breaks its contract (`CONFERE_RULE_CONTRACT`).
   * @throws TypeError if `asOf` is missing with a settlement term, or is not a date.
   *
   * @example
   * ```ts
   * const report = reconciler.run(payments, statement, { asOf: "2026-12-07" });
   * ```
   */
  run<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
    options: RunOptions = {},
  ): Report<TLeft, TRight> {
    return withLocale(this.#locale, () => this.#run(left, right, options));
  }

  #run<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[], options: RunOptions): Report<TLeft, TRight> {
    const term = this.#termOf(options.asOf);
    assertValidTxns(left);
    assertValidTxns(right);
    assertSeparateSources(left, right);

    const progress = new RunProgress(this, this.#rules.length);

    const uniqueLeft = dedupe(canonicalOrder(left), this.#duplicates);
    const uniqueRight = dedupe(canonicalOrder(right), this.#duplicates);
    const duplicates = duplicateBreaks(uniqueLeft.duplicates, uniqueRight.duplicates);
    progress.deduped(duplicates);

    const ruled = applyRules(this.#rules, uniqueLeft.unique, uniqueRight.unique, (rule, result) =>
      progress.ruled(rule.name, result.matches, result.breaks),
    );

    const missing = missingBreaks(ruled.left, ruled.right, term);
    progress.classified(missing);

    const breaks = [...duplicates, ...ruled.breaks, ...missing];

    return {
      matches: ruled.matches,
      breaks,
      rejections: ruled.rejections,
      summary: buildSummary(ruled.matches, breaks),
    };
  }

  /** `asOf` is required with a settlement term and checked whenever it is given. */
  #termOf(asOf: string | undefined): SettlementTerm | undefined {
    const settlement = this.#settlement;
    if (settlement === undefined && asOf === undefined) {
      return undefined;
    }

    assertAsOf(asOf);
    return settlement && new SettlementTerm(settlement, asOf);
  }
}
