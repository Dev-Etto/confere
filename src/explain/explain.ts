import { withLocale } from "#i18n";
import type { Locale } from "#i18n";
import type { Report, TxnRef } from "#model";
import type { Explanation } from "./explanation.js";
import { indexOf, keyOf } from "./report-index.js";
import type { Placement, ReportIndex } from "./report-index.js";
import { renderText } from "./text.js";
import { TEXTS } from "./texts.js";

/** Options of {@link explain}. */
export interface ExplainOptions {
  /** Language of the text, with amounts formatted to match. Default: the one set by `setLocale`. */
  readonly locale?: Locale;
}

function placementsFor(index: ReportIndex, txn: string | TxnRef): readonly Placement[] {
  const found = typeof txn === "string" ? index.byId.get(txn) : index.byKey.get(keyOf(txn));
  return found ?? [];
}

/**
 * Explains why a transaction matched, or why it did not.
 *
 * Works on any {@link Report}, including one read back from JSON, so the
 * report itself stays a plain, serializable object. The report is indexed on
 * the first call and the index is reused, so explaining every transaction of
 * a large report stays fast.
 *
 * @param report - A report returned by `Reconciler.run` (or parsed from its JSON).
 * @param txn - The transaction's `id`, or `{ source, id }` when the same id
 * exists in more than one source.
 * @param options - The language of the text. The reasons come from the report, in the language of its run.
 * @returns The explanation, or `undefined` if the transaction is not in the report.
 * @throws TypeError if `txn` is an id found in more than one source.
 *
 * @example
 * ```ts
 * const report = reconciler.run(payments, statement);
 * const why = explain(report, "pay_123");
 *
 * console.log(why?.text);
 * // ✗ pay_123 (ledger · R$100.00 · 2026-12-03) did not match
 * //   • reference: reference "E123" not found on the other side
 * //   • amount-date: near miss with stmt_88 (bank): same amount and currency on 2026-12-06, but 1 day(s) outside the ±2 day window
 * //   → missing_external: no rule found this transaction on the external (right) side
 * ```
 */
export function explain<TLeft, TRight>(
  report: Report<TLeft, TRight>,
  txn: string | TxnRef,
  options: ExplainOptions = {},
): Explanation<TLeft | TRight> | undefined {
  return withLocale(options.locale, () => explainIn(report, txn));
}

function explainIn<TLeft, TRight>(report: Report<TLeft, TRight>, txn: string | TxnRef): Explanation<TLeft | TRight> | undefined {
  const index = indexOf(report);
  const [placement, ...others] = placementsFor(index, txn);

  if (placement === undefined) {
    return undefined;
  }

  if (others.length > 0) {
    throw new TypeError(TEXTS.ambiguousId(placement.txn.id, [placement, ...others].map((p) => p.txn.source)));
  }

  const attempts = index.attempts.get(keyOf(placement.txn)) ?? [];

  return { ...placement, attempts, text: renderText(placement, attempts) } as Explanation<TLeft | TRight>;
}
