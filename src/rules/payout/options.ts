import { isSettlement } from "#calendars";
import type { SettlementOptions } from "#calendars";
import { FeeRule } from "../fee/fee-rule.js";
import type { FeeRuleOptions } from "../fee/fee-rule.js";
import { assertToleranceDays, DEFAULT_TOLERANCE_DAYS } from "../window/tolerance.js";
import type { PayoutIdReader } from "./by-id.js";
import { REASONS } from "./reasons.js";

/** The fee of each sale in a payout, as in {@link FeeRule}. */
export type PayoutFeeOptions = Pick<FeeRuleOptions, "percent" | "fixed" | "rounding">;

/** One payout id reader for each side. */
export interface PayoutIdReaders {
  /** Reads the payout id of a left transaction, e.g. from its `original` record. */
  readonly left: PayoutIdReader;

  /** Reads the payout id of a right transaction, e.g. its `reference`. */
  readonly right: PayoutIdReader;
}

/**
 * Options of the {@link PayoutRule}. Give a `payoutId`, a `settlement` or
 * both.
 */
export interface PayoutRuleOptions {
  /**
   * Reads the payout id of a transaction, e.g. the PSP's payout or transfer
   * id: one function for both sides, or `{ left, right }`. Transactions with
   * the same id and currency are one payout. Return `undefined` (or `""`)
   * when a transaction has none: it is then grouped by `settlement`, if
   * given, or passed on.
   *
   * Two transactions of one source with the same `reference` are duplicates,
   * so keep the payout id of the sales out of their `reference` (e.g. in
   * `original`).
   */
  readonly payoutId?: PayoutIdReader | PayoutIdReaders;

  /**
   * When sales are paid out (D+N on the PSP's calendar), to group the
   * transactions without a payout id: all the left transactions expected on
   * the same day form one group, whose net total must equal one credit.
   */
  readonly settlement?: SettlementOptions;

  /**
   * How many calendar days the credit may be from the expected payout date,
   * with `settlement`. Default: `0`.
   */
  readonly toleranceDays?: number;

  /**
   * The PSP's fee on each sale: a {@link FeeRule} or its `percent`, `fixed`
   * and `rounding` options. Charged on positive amounts only; refunds are
   * netted without a fee. Default: no fee.
   */
  readonly fee?: FeeRule | PayoutFeeOptions;

  /**
   * The largest group checked with `settlement`; larger groups are passed on
   * with a rejection. Groups are only added up, so the default is no limit
   * (`Infinity`): set one to flag a suspiciously large payout.
   */
  readonly maxGroupSize?: number;
}

/** The options after validation, with defaults applied. */
export interface ResolvedPayoutOptions {
  readonly payoutId: PayoutIdReaders | undefined;
  readonly settlement: SettlementOptions | undefined;
  readonly toleranceDays: number;
  readonly fee: FeeRule | undefined;
  readonly maxGroupSize: number;
}

/** Default largest group checked with `settlement`. */
/** No limit: a group is only added up, and an exact sum to the centavo does not close by chance. */
export const DEFAULT_MAX_GROUP_SIZE = Number.POSITIVE_INFINITY;
const MIN_GROUP_SIZE = 1;

function readersOf(payoutId: unknown): PayoutIdReaders | undefined {
  if (payoutId === undefined) {
    return undefined;
  }

  if (typeof payoutId === "function") {
    const reader = payoutId as PayoutIdReader;
    return Object.freeze({ left: reader, right: reader });
  }

  const { left, right } = (payoutId ?? {}) as Partial<PayoutIdReaders>;
  if (typeof left !== "function" || typeof right !== "function") {
    throw new TypeError(REASONS.invalidPayoutId);
  }

  return Object.freeze({ left, right });
}

function settlementOf(settlement: unknown): SettlementOptions | undefined {
  if (settlement === undefined) {
    return undefined;
  }

  if (!isSettlement(settlement)) {
    throw new TypeError(REASONS.invalidSettlement);
  }

  return Object.freeze({ calendar: settlement.calendar, days: settlement.days });
}

function feeRuleOf(fee: unknown): FeeRule | undefined {
  if (fee === undefined || fee instanceof FeeRule) {
    return fee;
  }

  if (typeof fee !== "object" || fee === null) {
    throw new TypeError(REASONS.invalidFee(fee));
  }

  const { percent, fixed, rounding } = fee as PayoutFeeOptions;
  return new FeeRule({ percent, fixed, rounding });
}

function assertMaxGroupSize(maxGroupSize: number): void {
  const isLimit = Number.isSafeInteger(maxGroupSize) || maxGroupSize === Number.POSITIVE_INFINITY;
  if (!isLimit || maxGroupSize < MIN_GROUP_SIZE) {
    throw new TypeError(REASONS.invalidMaxGroupSize(maxGroupSize));
  }
}

/** Throws a `TypeError` if an option is invalid, or if there is neither a `payoutId` nor a `settlement`. */
export function resolveOptions(options: PayoutRuleOptions): ResolvedPayoutOptions {
  const { toleranceDays = DEFAULT_TOLERANCE_DAYS, maxGroupSize = DEFAULT_MAX_GROUP_SIZE } = options;
  const payoutId = readersOf(options.payoutId);
  const settlement = settlementOf(options.settlement);

  if (payoutId === undefined && settlement === undefined) {
    throw new TypeError(REASONS.noGrouping);
  }

  assertToleranceDays("PayoutRule", toleranceDays);
  assertMaxGroupSize(maxGroupSize);

  return { payoutId, settlement, toleranceDays, fee: feeRuleOf(options.fee), maxGroupSize };
}
