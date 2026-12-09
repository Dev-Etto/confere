import type { Txn } from "#model";
import { fromRecords } from "#records";
import { HINTS } from "./hints.js";
import type { FromOfxOptions } from "./options.js";
import { parseOfx } from "./parse-ofx.js";
import type { OfxTransaction } from "./statement.js";

const byFitId = (transaction: OfxTransaction): string => transaction.fitId;

/**
 * Reads the transactions of every statement of an OFX file as {@link Txn}s:
 * the `FITID` is the id and, by default, the reference; the amount is in
 * minor units; the date is `DTPOSTED`; the counterparty is `NAME`. Each
 * transaction is kept in `txn.original`.
 *
 * @param input - The OFX as text, or as bytes (`Uint8Array` or `Buffer`).
 * @param options - The source name, the reference and the encoding.
 * @returns The transactions, in the order of the file.
 * @throws TypeError if the source, the reference or the encoding is invalid.
 * @throws `ConfereError` as {@link parseOfx}, or if two transactions share a `FITID`.
 *
 * @example
 * ```ts
 * import { readFileSync } from "node:fs";
 * import { confere } from "confere";
 * import { fromOfx } from "confere/ofx";
 *
 * const bank = fromOfx(readFileSync("extrato.ofx"), { source: "bank" });
 * const report = confere(ledger, bank, { toleranceDays: 1 });
 * ```
 */
export function fromOfx(input: string | Uint8Array, options: FromOfxOptions): Txn<OfxTransaction>[] {
  const { source, reference = byFitId, id = byFitId } = options;
  if (typeof reference !== "function" || typeof id !== "function") {
    throw new TypeError(HINTS.invalidReference);
  }

  const transactions = parseOfx(input, options).flatMap((statement) => statement.transactions);
  return fromRecords(
    transactions,
    { id, amount: "amount", date: "date", currency: "currency", reference, counterparty: "name" },
    { source },
  );
}
