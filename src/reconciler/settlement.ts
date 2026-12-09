import { isSettlement } from "#calendars";
import type { SettlementOptions } from "#calendars";
import type { Txn } from "#model";
import { isValidDate, quote } from "#validation";
import { REASONS } from "./reasons.js";

/**
 * Options of one `Reconciler.run`.
 */
export interface RunOptions {
  /**
   * The reference date of the reconciliation, as `YYYY-MM-DD`: the last day
   * the external data covers. Required with `settlement`. confere never reads
   * the clock, so the same run always gives the same report.
   */
  readonly asOf?: string;
}

/** Throws a `TypeError` unless `settlement` is absent or has a calendar and a non-negative integer of days. */
export function assertSettlement(settlement: unknown): asserts settlement is SettlementOptions | undefined {
  if (settlement === undefined) {
    return;
  }

  if (!isSettlement(settlement)) {
    throw new TypeError(REASONS.invalidSettlement);
  }
}

/** Throws a `TypeError` for an `asOf` that is missing or not a date. */
export function assertAsOf(asOf: unknown): asserts asOf is string {
  if (!isValidDate(asOf)) {
    throw new TypeError(REASONS.invalidAsOf(quote(asOf)));
  }
}

/**
 * The settlement term of one run. Expected dates are cached per transaction
 * date, since many transactions share a date.
 */
export class SettlementTerm {
  readonly #settlement: SettlementOptions;
  readonly #asOf: string;
  readonly #expectedByDate = new Map<string, string>();

  /** `asOf` is the last day the external data covers. */
  constructor(settlement: SettlementOptions, asOf: string) {
    this.#settlement = settlement;
    this.#asOf = asOf;
  }

  /** The reference date of the run. */
  get asOf(): string {
    return this.#asOf;
  }

  /** Business days until the money settles. */
  get days(): number {
    return this.#settlement.days;
  }

  /** The date the transaction should appear on the external side. */
  expectedDate(txn: Txn<unknown>): string {
    const cached = this.#expectedByDate.get(txn.date);
    if (cached !== undefined) {
      return cached;
    }

    const expected = this.#settlement.calendar.addBusinessDays(txn.date, this.#settlement.days);
    this.#expectedByDate.set(txn.date, expected);
    return expected;
  }

  /** Still within the term: the expected date is after the last day the external data covers. */
  isPending(expected: string): boolean {
    return expected > this.#asOf;
  }
}
