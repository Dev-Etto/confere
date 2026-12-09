import type { Txn } from "#model";
import { normalizerOf, referenceOf } from "../reference/normalize.js";
import type { NormalizeOption, ReferenceNormalizer } from "../reference/normalize.js";
import { Rule } from "../rule.js";
import type { RuleResult } from "../rule.js";
import { assertToleranceDays, DEFAULT_TOLERANCE_DAYS } from "../window/tolerance.js";
import { matchInWindows } from "../window/window-match.js";
import type { WindowStrategy } from "../window/window-match.js";
import { percentToFraction } from "./percent.js";
import { REASONS } from "./reasons.js";
import { multiplyRounded, Rounding } from "./rounding.js";
import type { Fraction } from "./rounding.js";

/**
 * Options of the {@link FeeRule}. confere ships no PSP's fees: set your own.
 */
export interface FeeRuleOptions {
  /** Percentage fee, e.g. `3.99` for 3.99%, from 0 to 100 with at most six decimals. Default: `0`. */
  readonly percent?: number;

  /** Fixed fee per transaction, in minor units, e.g. `50` for R$ 0,50. Default: `0`. */
  readonly fixed?: number;

  /** How the percentage part is rounded to the minor unit. Default: {@link Rounding.HalfUp}. */
  readonly rounding?: Rounding;

  /** How many days apart the dates may be, as in {@link AmountDateRule}. Default: `0`. */
  readonly toleranceDays?: number;

  /**
   * Also require the same `reference` on both sides. Transactions without a
   * reference are passed on. Use it to run the fee rule before
   * {@link ReferenceRule}, when the PSP keeps the sale's reference: otherwise
   * the reference rule reports the fee as an `amount_mismatch`. Default: `false`.
   */
  readonly sameReference?: boolean;

  /** How references are normalized with `sameReference`, as in {@link ReferenceRule}. Default: `false`. */
  readonly normalize?: NormalizeOption;
}

const NO_FEE = 0;
const ROUNDINGS: ReadonlySet<unknown> = new Set(Object.values(Rounding));
const ZERO_PERCENT: Fraction = { numerator: 0n, denominator: 1n };

function assertPercent(percent: number): Fraction {
  const fraction = percentToFraction(percent);
  if (fraction === undefined) {
    throw new TypeError(REASONS.invalidPercent(percent));
  }

  return fraction;
}

function assertOptions(fixed: number, rounding: unknown, sameReference: unknown): void {
  if (!Number.isSafeInteger(fixed) || fixed < 0) {
    throw new TypeError(REASONS.invalidFixed(fixed));
  }

  if (!ROUNDINGS.has(rounding)) {
    throw new TypeError(REASONS.invalidRounding(rounding));
  }

  if (typeof sameReference !== "boolean") {
    throw new TypeError(REASONS.invalidSameReference(sameReference));
  }
}

/**
 * Matches a sale on the left with what the PSP paid on the right after
 * deducting its fee: R$ 100,00 sold at 3.99% becomes R$ 96,01 received. The
 * match records the fee as its `explainedDifference`.
 *
 * The fee of a left amount is `round(amount × percent / 100) + fixed`, with
 * the rounding given in the options (half-up by default). The percentage is
 * read as an exact decimal and computed with integers, so there is no float
 * error at the rounding limits. Then it pairs like {@link AmountDateRule}:
 * same currency, the right amount equal to the left amount minus the fee,
 * dates within `toleranceDays`, never guessing between candidates.
 *
 * Only positive left amounts (sales) are considered; refunds and other
 * non-positive amounts are passed on untouched.
 *
 * @example
 * ```ts
 * const rule = new FeeRule({ percent: 3.99, fixed: 50, toleranceDays: 1 });
 *
 * const reconciler = new Reconciler({
 *   rules: [new ReferenceRule(), new AmountDateRule(), rule],
 * });
 * ```
 */
export class FeeRule extends Rule {
  /** `"fee"`, recorded in matches, breaks and rejections. */
  readonly name = "fee";

  readonly #percent: number;
  readonly #fixed: number;
  readonly #rounding: Rounding;
  readonly #toleranceDays: number;
  readonly #sameReference: boolean;
  readonly #normalizer: ReferenceNormalizer;
  readonly #fraction: Fraction;
  readonly #strategy: WindowStrategy;

  /** Throws a `TypeError` if an option is invalid, or if there is no fee at all. */
  constructor(options: FeeRuleOptions = {}) {
    super();

    const {
      percent = NO_FEE,
      fixed = NO_FEE,
      rounding = Rounding.HalfUp,
      toleranceDays = DEFAULT_TOLERANCE_DAYS,
      sameReference = false,
      normalize = false,
    } = options;
    const fraction = percent === NO_FEE ? ZERO_PERCENT : assertPercent(percent);
    assertOptions(fixed, rounding, sameReference);
    assertToleranceDays("FeeRule", toleranceDays);
    if (percent === NO_FEE && fixed === NO_FEE) {
      throw new TypeError(REASONS.noFee);
    }

    this.#percent = percent;
    this.#fixed = fixed;
    this.#rounding = rounding;
    this.#toleranceDays = toleranceDays;
    this.#sameReference = sameReference;
    this.#normalizer = normalizerOf("FeeRule", normalize);
    this.#fraction = fraction;
    this.#strategy = this.#buildStrategy();
  }

  /** Percentage fee, e.g. `3.99`. */
  get percent(): number {
    return this.#percent;
  }

  /** Fixed fee in minor units. */
  get fixed(): number {
    return this.#fixed;
  }

  /** How the percentage part is rounded. */
  get rounding(): Rounding {
    return this.#rounding;
  }

  /** How many days apart the dates may be. */
  get toleranceDays(): number {
    return this.#toleranceDays;
  }

  /** Whether both sides must share the reference. */
  get sameReference(): boolean {
    return this.#sameReference;
  }

  /**
   * The fee on a gross amount in minor units.
   *
   * @param amount - The gross amount, a non-negative integer in minor units.
   * @returns The percentage part, rounded, plus the fixed fee.
   * @throws TypeError if `amount` is not a non-negative integer.
   *
   * @example
   * ```ts
   * new FeeRule({ percent: 3.99 }).feeOf(10_000); // 399
   * ```
   */
  feeOf(amount: number): number {
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new TypeError(REASONS.invalidFeeAmount(amount));
    }

    return multiplyRounded(amount, this.#fraction, this.#rounding) + this.#fixed;
  }

  /**
   * Matches sales with what was received after the fee, within the date window.
   *
   * @param left - Remaining transactions from the left (internal) side.
   * @param right - Remaining transactions from the right (external) side.
   * @returns The matches, breaks and rejections, and what is left for the next rule.
   */
  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    return matchInWindows(this.#strategy, left, right);
  }

  /** `undefined` passes the transaction on: no reference when one is required. */
  #keyOf(txn: Txn<unknown>, amount: number): string | undefined {
    if (!this.#sameReference) {
      return `${txn.currency}:${amount}`;
    }

    const reference = referenceOf(txn, this.#normalizer);
    return reference === undefined ? undefined : JSON.stringify([txn.currency, amount, reference]);
  }

  /** Only sales whose net is still a credit: a fee as large as the sale leaves nothing to receive. */
  #netKeyOf(txn: Txn<unknown>): string | undefined {
    const net = txn.amount > 0 ? txn.amount - this.feeOf(txn.amount) : 0;
    return net > 0 ? this.#keyOf(txn, net) : undefined;
  }

  #buildStrategy(): WindowStrategy {
    const tolerance = this.#toleranceDays;

    return {
      name: this.name,
      toleranceDays: tolerance,
      leftKey: (txn) => this.#netKeyOf(txn),
      rightKey: (txn) => this.#keyOf(txn, txn.amount),
      matched: (left, _right, daysApart) => {
        const fee = this.feeOf(left.amount);
        return {
          reason: REASONS.matched(fee, daysApart, tolerance),
          explainedDifference: { amount: fee, reason: REASONS.difference },
        };
      },
      ambiguous: (leftCount, rightCount) => REASONS.ambiguous(leftCount, rightCount, tolerance),
      nearMiss: (candidate, daysOutside) => REASONS.nearMiss(candidate.date, daysOutside, tolerance),
      notFound: () => (this.#sameReference ? REASONS.notFoundSameReference : REASONS.notFound),
    };
  }
}
