import type { Txn } from "#model";
import { fromRecords } from "#records";
import { HINTS } from "./hints.js";
import type { FromOfxOptions } from "./options.js";
import { parseOfx } from "./parse-ofx.js";
import type { OfxTransaction } from "./statement.js";

const FIRST = 1;
const SECOND = 2;

/**
 * The default ids: the `FITID`, else the date. Banks repeat FITIDs for
 * different transactions (Caixa writes `0`, Nubank shares one between a
 * purchase and its IOF), so a repeated one gets `#2`, `#3`... in the order
 * of the file, skipping any id that another transaction already has.
 */
function defaultIds(transactions: readonly OfxTransaction[]): ReadonlyMap<OfxTransaction, string> {
  const bases = transactions.map((transaction) => transaction.fitId ?? transaction.date);
  const taken = new Set(bases);
  const used = new Set<string>();
  const next = new Map<string, number>();
  const numbered = (base: string): string => {
    let count = next.get(base) ?? SECOND;
    while (taken.has(`${base}#${count}`)) {
      count += 1;
    }

    next.set(base, count + 1);
    taken.add(`${base}#${count}`);
    return `${base}#${count}`;
  };

  return new Map(
    transactions.map((transaction, index) => {
      const base = bases[index] as string;
      const id = used.has(base) ? numbered(base) : base;
      used.add(id);
      return [transaction, id];
    }),
  );
}

/** The `FITID`s that appear once: a repeated one names no single transaction, so it is no reference. */
function uniqueFitIds(transactions: readonly OfxTransaction[]): ReadonlySet<string> {
  const fitIds = transactions.flatMap(({ fitId }) => (fitId === undefined ? [] : [fitId]));
  const counts = new Map<string, number>();
  for (const fitId of fitIds) {
    counts.set(fitId, (counts.get(fitId) ?? 0) + 1);
  }

  return new Set(fitIds.filter((fitId) => counts.get(fitId) === FIRST));
}

/**
 * Reads the transactions of every statement of an OFX file as {@link Txn}s:
 * the `FITID` is the id and, when no other transaction repeats it, the
 * reference; a repeated `FITID` gets `#2`, `#3`... and one that is missing
 * gives way to the date. The amount is in
 * minor units; the date is `DTPOSTED`; the counterparty is `NAME`. Each
 * transaction is kept in `txn.original`.
 *
 * @param input - The OFX as text, or as bytes (`Uint8Array` or `Buffer`).
 * @param options - The source name, the reference and the encoding.
 * @returns The transactions, in the order of the file.
 * @throws TypeError if the source, the reference or the encoding is invalid.
 * @throws `ConfereError` as {@link parseOfx}, or if the `id` option gives two transactions the same id.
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
  const { source, reference, id } = options;
  if (![reference, id].every((option) => option === undefined || typeof option === "function")) {
    throw new TypeError(HINTS.invalidReference);
  }

  const transactions = parseOfx(input, options).flatMap((statement) => statement.transactions);
  const ids = defaultIds(transactions);
  const unique = uniqueFitIds(transactions);
  return fromRecords(
    transactions,
    {
      id: id ?? ((transaction) => ids.get(transaction) as string),
      amount: "amount",
      date: "date",
      currency: "currency",
      reference: reference ?? (({ fitId }) => (fitId !== undefined && unique.has(fitId) ? fitId : undefined)),
      counterparty: "name",
    },
    { source },
  );
}
