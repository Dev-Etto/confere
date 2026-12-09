import { calendars } from "#calendars";
import type { BusinessCalendar } from "#calendars";
import type { ReconcilerOptions } from "#reconciler";
import { AmountDateRule, FeeRule } from "#rules";
import type { FeeRuleOptions, ReferenceNormalizer, Rule } from "#rules";
import { normalizeNossoNumero, normalizePixId } from "./normalize.js";
import { BoletoRule, PixRule } from "./rules.js";

/** The PSP's fee, as in {@link FeeRuleOptions}. confere ships no fee values: set your own. */
export type PresetFee = Pick<FeeRuleOptions, "percent" | "fixed" | "rounding">;

/**
 * Options shared by the Brazilian presets.
 */
export interface PresetOptions {
  /** Fee the PSP or bank deducts before paying out. Default: none. */
  readonly fee?: PresetFee;

  /** Business days until the money settles (D+N). */
  readonly settlementDays?: number;

  /** Calendar of whoever settles the money. Default: `calendars.br()`. */
  readonly calendar?: BusinessCalendar;
}

/**
 * Options of `presets.pix`.
 */
export interface PixPresetOptions extends PresetOptions {
  /** Days apart the dates may be when a Pix is matched by amount and date, not by id. Default: `0`. */
  readonly toleranceDays?: number;
}

const PIX_SETTLEMENT_DAYS = 0;
const BOLETO_SETTLEMENT_DAYS = 1;
const DEFAULT_TOLERANCE_DAYS = 0;

/**
 * A shared id already tells which transactions go together, so the window of
 * a fee match by id only guards against an id reused long after.
 */
const SAME_ID_WINDOW_DAYS = 31;

function feeByIdRule(fee: PresetFee, normalize: ReferenceNormalizer): FeeRule {
  return new FeeRule({ ...fee, sameReference: true, normalize, toleranceDays: SAME_ID_WINDOW_DAYS });
}

function settlementOf(options: PresetOptions, defaultDays: number) {
  return {
    calendar: options.calendar ?? calendars.br(),
    days: options.settlementDays ?? defaultDays,
  };
}

/**
 * Pix: matches by `txid` or end-to-end ID first, then by amount and date for
 * a Pix the ids did not match: one side may have no id, or the `txid` while
 * the other has the end-to-end ID. An amount shared by two candidates is
 * never guessed: it becomes an `ambiguous` break. With a `fee`, the payout net of the fee is
 * matched too, by id and then by amount. Settles in D+0 by default, on the
 * Brazilian calendar.
 *
 * Returns options for a `Reconciler`, so they can be spread and extended.
 *
 * @example
 * ```ts
 * const reconciler = new Reconciler(presets.pix({ fee: { percent: 0.99 } }));
 * const report = reconciler.run(payments, statement, { asOf: "2026-12-07" });
 * ```
 */
function pix(options: PixPresetOptions = {}): ReconcilerOptions {
  const { fee, toleranceDays = DEFAULT_TOLERANCE_DAYS } = options;
  const byId: Rule[] = fee === undefined ? [new PixRule()] : [feeByIdRule(fee, normalizePixId), new PixRule()];
  const byAmount: Rule[] =
    fee === undefined
      ? [new AmountDateRule({ toleranceDays })]
      : [new AmountDateRule({ toleranceDays }), new FeeRule({ ...fee, toleranceDays })];

  return { rules: [...byId, ...byAmount], settlement: settlementOf(options, PIX_SETTLEMENT_DAYS) };
}

/**
 * Boleto: matches by "nosso número". With a `fee` (usually a fixed tariff),
 * the payout net of the fee is matched too. Settles in D+1 by default, on the
 * Brazilian calendar.
 *
 * Returns options for a `Reconciler`, so they can be spread and extended.
 *
 * @example
 * ```ts
 * const reconciler = new Reconciler(presets.boleto({ fee: { fixed: 250 }, settlementDays: 2 }));
 * ```
 */
function boleto(options: PresetOptions = {}): ReconcilerOptions {
  const { fee } = options;
  const rules: Rule[] =
    fee === undefined ? [new BoletoRule()] : [feeByIdRule(fee, normalizeNossoNumero), new BoletoRule()];

  return { rules, settlement: settlementOf(options, BOLETO_SETTLEMENT_DAYS) };
}

/**
 * Ready-made reconciliation setups for Brazilian payment methods.
 */
export const presets = Object.freeze({
  /** Pix: by `txid` or end-to-end ID, then by amount and date; D+0. See {@link pix}. */
  pix,
  /** Boleto: by "nosso número"; D+1. See {@link boleto}. */
  boleto,
});
