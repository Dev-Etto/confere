import type { Break, BreakType } from "./break.js";
import type { Match } from "./match.js";
import type { Rejection } from "./rejection.js";

/**
 * Amounts per currency: ISO 4217 code → amount in the currency's minor unit.
 *
 * @example
 * ```ts
 * const totals: AmountsByCurrency = { BRL: 15000, USD: 2599 };
 * ```
 */
export type AmountsByCurrency = Readonly<Record<string, number>>;

/**
 * Totals of a reconciliation.
 */
export interface Summary {
  /** Number of matches. */
  readonly matches: number;

  /** Number of breaks. */
  readonly breaks: number;

  /** Number of breaks of each type (types with no breaks are `0`). */
  readonly breaksByType: Readonly<Record<BreakType, number>>;

  /**
   * Sum of the absolute amounts of every transaction in a break, per
   * currency; currencies with no breaks are omitted. Both sides of an
   * `amount_mismatch` count in full (R$ 100 vs R$ 99 adds R$ 199), and
   * `pending_settlement` counts too: it is what still needs a look, not the
   * difference between the sides.
   */
  readonly unexplained: AmountsByCurrency;
}

/**
 * Result of a reconciliation.
 *
 * It is a plain object: `JSON.parse(JSON.stringify(report))` gives back an
 * equal report, as long as the `original` records are JSON-safe.
 *
 * @typeParam TLeft - Type of the original records on the left (internal) side.
 * @typeParam TRight - Type of the original records on the right (external) side.
 */
export interface Report<TLeft = unknown, TRight = unknown> {
  /** Transactions matched by the rules. */
  readonly matches: readonly Match<TLeft, TRight>[];

  /** Divergences left after all rules ran. */
  readonly breaks: readonly Break<TLeft, TRight>[];

  /** Why each rule discarded candidates, in the order the rules ran. Used by `explain()`. */
  readonly rejections: readonly Rejection[];

  /** Totals of the reconciliation. */
  readonly summary: Summary;
}
