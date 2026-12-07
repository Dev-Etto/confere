/**
 * How the percentage part of a fee is rounded to the currency's minor unit.
 * Fixed fees are already whole minor units.
 *
 * Use the object for values (`Rounding.HalfEven`) and the type of the same
 * name for annotations.
 */
export const Rounding = {
  /** Halves round up: 39.5 → 40, 39.4 → 39. The most common rule for fees. */
  HalfUp: "half-up",
  /** Halves round to the even neighbor (banker's rounding): 38.5 → 38, 39.5 → 40. */
  HalfEven: "half-even",
  /** Always round down (truncate): 39.9 → 39. */
  Down: "down",
  /** Always round up: 39.1 → 40. */
  Up: "up",
} as const;

/** One of the values of {@link Rounding}. */
export type Rounding = (typeof Rounding)[keyof typeof Rounding];

/** An exact fraction, so the percentage never goes through float arithmetic. */
export interface Fraction {
  readonly numerator: bigint;
  readonly denominator: bigint;
}

interface Division {
  readonly quotient: bigint;
  readonly doubledRest: bigint;
  readonly denominator: bigint;
}

const ZERO = 0n;
const ONE = 1n;
const TWO = 2n;

const isOdd = (value: bigint) => value % TWO === ONE;

const ROUNDERS: Readonly<Record<Rounding, (division: Division) => bigint>> = {
  [Rounding.Down]: ({ quotient }) => quotient,
  [Rounding.Up]: ({ quotient, doubledRest }) => (doubledRest > ZERO ? quotient + ONE : quotient),
  [Rounding.HalfUp]: ({ quotient, doubledRest, denominator }) =>
    doubledRest >= denominator ? quotient + ONE : quotient,
  [Rounding.HalfEven]: ({ quotient, doubledRest, denominator }) => {
    if (doubledRest === denominator) {
      return isOdd(quotient) ? quotient + ONE : quotient;
    }

    return doubledRest > denominator ? quotient + ONE : quotient;
  },
};

/** `value × fraction`, rounded; `value` must be non-negative. Exact for any safe integer. */
export function multiplyRounded(value: number, fraction: Fraction, rounding: Rounding): number {
  const product = BigInt(value) * fraction.numerator;
  const division: Division = {
    quotient: product / fraction.denominator,
    doubledRest: (product % fraction.denominator) * TWO,
    denominator: fraction.denominator,
  };

  return Number(ROUNDERS[rounding](division));
}
