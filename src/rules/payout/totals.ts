import type { Txn } from "#model";

/** The fee charged on one positive amount, in minor units. */
export type FeeOf = (amount: number) => number;

/** What a group of transactions adds up to, before and after fees. */
export interface PayoutTotals {
  readonly gross: number;
  readonly fees: number;
  readonly net: number;
}

const NO_FEE = 0;

/** Charges nothing, for payouts without fees. */
export const noFee: FeeOf = () => NO_FEE;

const feeOn = (feeOf: FeeOf, amount: number) => (amount > 0 ? feeOf(amount) : NO_FEE);

/** Fees are charged on sales only: refunds and zero amounts are netted without a fee. */
export function totalsOf(txns: readonly Txn<unknown>[], feeOf: FeeOf): PayoutTotals {
  const gross = txns.reduce((sum, txn) => sum + txn.amount, 0);
  const fees = txns.reduce((sum, txn) => sum + feeOn(feeOf, txn.amount), 0);

  return { gross, fees, net: gross - fees };
}
