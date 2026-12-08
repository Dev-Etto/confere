import type { Locale } from "#i18n";
import type { DuplicateOptions } from "#dedupe";
import type { Report, Txn } from "#model";
import { AmountDateRule, ReferenceRule } from "#rules";
import type { Rule } from "#rules";
import { Reconciler } from "./reconciler.js";
import type { SettlementOptions } from "./settlement.js";

/**
 * Options of {@link confere} and {@link defaultRules}.
 */
export interface ConfereOptions {
  /** Days apart the dates may be in the amount and date rule. Default: `0` (same day only). */
  readonly toleranceDays?: number;

  /** Trim and uppercase references before comparing them. Default: `false`. */
  readonly normalizeReferences?: boolean;

  /** How duplicates are found within each source. See {@link DuplicateOptions}. */
  readonly duplicates?: DuplicateOptions;

  /** Settlement term (D+N) of the left side. Requires `asOf`. See {@link SettlementOptions}. */
  readonly settlement?: SettlementOptions;

  /** Reference date of the reconciliation: the last day the right side covers. */
  readonly asOf?: string;

  /** Language of the reasons in the report. Default: the one set by `setLocale`. */
  readonly locale?: Locale;
}

/**
 * The rules {@link confere} runs, in order: {@link ReferenceRule}, then
 * {@link AmountDateRule} on what is left.
 *
 * Use it to start a {@link Reconciler} from the defaults and add your own
 * rules after them.
 *
 * @param options - `toleranceDays` and `normalizeReferences`; the other options are ignored.
 * @returns A new list of rules.
 *
 * @example
 * ```ts
 * const reconciler = new Reconciler({
 *   rules: [...defaultRules({ toleranceDays: 2 }), new MyRule()],
 * });
 * ```
 */
export function defaultRules(options: ConfereOptions = {}): Rule[] {
  const { toleranceDays, normalizeReferences } = options;

  return [
    new ReferenceRule({ normalize: normalizeReferences }),
    new AmountDateRule({ toleranceDays }),
  ];
}

/**
 * Reconciles `left` (internal, e.g. your database) against `right`
 * (external, e.g. a bank statement) with the {@link defaultRules}: first by
 * reference, then by amount and date.
 *
 * The one-line way in. For your own rules, use a {@link Reconciler}.
 *
 * @param left - The internal transactions, e.g. from your database.
 * @param right - The external transactions, e.g. from a bank statement.
 * @param options - Date tolerance, reference normalization, duplicates, settlement, `asOf` and `locale`.
 * @returns The report of the reconciliation.
 * @throws {@link ConfereError} if a transaction is invalid.
 * @throws TypeError if an option is invalid.
 *
 * @example
 * ```ts
 * const report = confere(payments, bankStatement, { toleranceDays: 2 });
 *
 * report.summary.unexplained; // { BRL: 20000 }
 * explain(report, "pay_123")?.text;
 * ```
 */
export function confere<TLeft, TRight>(
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
  options: ConfereOptions = {},
): Report<TLeft, TRight> {
  const { duplicates, settlement, asOf, locale } = options;
  const reconciler = new Reconciler({ rules: defaultRules(options), duplicates, settlement, locale });

  return reconciler.run(left, right, { asOf });
}
