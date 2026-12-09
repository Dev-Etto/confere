import type { Txn } from "#model";
import { fromRecords } from "#records";
import { cnabError } from "./fields.js";
import { HINTS } from "./hints.js";
import type { FromCnabOptions } from "./options.js";
import { parseCnab } from "./parse-cnab.js";
import type { CnabRecord } from "./record.js";

const BRL = "BRL";

const byNossoNumero = (record: CnabRecord): string | undefined =>
  record.nossoNumero === "" ? undefined : record.nossoNumero;

const idOf = (record: CnabRecord): string => `${record.nossoNumero}:${record.line}`;

function amountOf(record: CnabRecord): number {
  if (record.paidAmount === undefined) {
    throw cnabError(HINTS.noPaidAmount(record.line), HINTS.noPaidAmountHint);
  }

  return record.paidAmount;
}

function dateOf(record: CnabRecord): string {
  const date = record.creditDate ?? record.occurrenceDate;
  if (date === undefined) {
    throw cnabError(HINTS.noDate(record.line), HINTS.noDateHint);
  }

  return date;
}

/**
 * Reads the paid boletos ("títulos liquidados") of a CNAB 240 or CNAB 400
 * return file as {@link Txn}s in BRL, ready to reconcile with
 * `presets.boleto()`: the reference is the "nosso número", the amount is the
 * amount paid in centavos, and the date is the credit date (the occurrence
 * date when the bank sends none). The id is `nossoNumero:line`. Boletos that
 * were not paid (registered, rejected, written off) are left out. Each record
 * is kept in `txn.original`.
 *
 * @param input - The file as text, or as bytes (`Uint8Array` or `Buffer`).
 * @param options - The source name, the reference, more layouts and the encoding.
 * @returns One transaction per paid boleto, in the order of the file.
 * @throws TypeError if the source, the reference, a layout or the encoding is invalid.
 * @throws `ConfereError` as {@link parseCnab}, or if a paid boleto has no amount paid or no date.
 *
 * @example
 * ```ts
 * import { readFileSync } from "node:fs";
 * import { Reconciler } from "confere";
 * import { fromCnab, presets } from "confere/br";
 *
 * const bank = fromCnab(readFileSync("retorno.ret"), { source: "bank" });
 * const report = new Reconciler(presets.boleto()).run(boletos, bank, { asOf: "2026-12-07" });
 * ```
 */
export function fromCnab(input: string | Uint8Array, options: FromCnabOptions): Txn<CnabRecord>[] {
  const { source, reference = byNossoNumero } = options;
  if (typeof reference !== "function") {
    throw new TypeError(HINTS.invalidReference);
  }

  const settled = parseCnab(input, options).filter((record) => record.settled);
  return fromRecords(
    settled,
    { id: idOf, amount: amountOf, date: dateOf, reference, counterparty: "payerName" },
    { source, currency: BRL },
  );
}
