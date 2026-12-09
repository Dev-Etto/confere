import type { Txn } from "#model";
import { assertValidTxns } from "#validation";
import { HINTS } from "./hints.js";
import type { FieldSource, FromRecordsOptions, RecordMapping } from "./mapping.js";

type Reader<Row, Value> = (row: Row) => Value;

function readerOf<Row, Value>(field: FieldSource<Row, Value>): Reader<Row, Value> {
  if (typeof field === "function") {
    return field;
  }

  return (row) => row[field] as Value;
}

function optionalReaderOf<Row, Value>(field: FieldSource<Row, Value> | undefined): Reader<Row, Value | undefined> {
  return field === undefined ? () => undefined : readerOf(field);
}

function currencyReaderOf<Row>(mapping: RecordMapping<Row>, currency: string | undefined): Reader<Row, string> {
  if (mapping.currency !== undefined) {
    return readerOf(mapping.currency);
  }

  if (currency === undefined) {
    throw new TypeError(HINTS.noCurrency);
  }

  return () => currency;
}

/** `null` and `undefined` leave the field out, so the transaction stays JSON-equal to a hand-written one. */
/** A number becomes text; a missing id stays missing, so validation names it instead of an id `"undefined"`. */
function idOf(value: unknown): string {
  return value === undefined || value === null ? (value as unknown as string) : String(value);
}

function present<Key extends string>(key: Key, value: string | null | undefined): Partial<Record<Key, string>> {
  return value === null || value === undefined ? {} : ({ [key]: value } as Record<Key, string>);
}

/**
 * Converts the user's records (database rows, parsed CSV lines, API objects)
 * into transactions, keeping each record in `txn.original`.
 *
 * Every field of the mapping is a column of the row, with autocomplete and a
 * compile error for a column that does not exist or has the wrong type, or a
 * function for anything that needs converting. The result is validated, so a
 * bad record fails here with a `ConfereError` that names its id.
 *
 * Records end up in reports through `original`, so they should be JSON-safe.
 *
 * @param rows - The records to convert.
 * @param mapping - Where each field comes from. See {@link RecordMapping}.
 * @param options - The source name, and the currency when it is the same for every record.
 * @returns One transaction per record, in the same order.
 * @throws TypeError if `source` is empty, or if there is no currency in the mapping or the options.
 * @throws {@link ConfereError} if a transaction is invalid (see `assertValidTxns`).
 *
 * @example
 * ```ts
 * const internal = fromRecords(
 *   rows,
 *   { id: "id", amount: "amount_cents", date: "paid_at", reference: "txid" },
 *   { source: "internal", currency: "BRL" },
 * );
 *
 * const bank = fromRecords(
 *   statementLines,
 *   { id: "line", amount: (row) => toMinor(row.valor, "BRL"), date: "data" },
 *   { source: "bank", currency: "BRL" },
 * );
 * ```
 */
export function fromRecords<Row>(
  rows: readonly Row[],
  mapping: RecordMapping<Row>,
  options: FromRecordsOptions,
): Txn<Row>[] {
  const { source, currency } = options;
  if (typeof source !== "string" || source === "") {
    throw new TypeError(HINTS.noSource);
  }

  const readId = readerOf(mapping.id);
  const readAmount = readerOf(mapping.amount);
  const readDate = readerOf(mapping.date);
  const readCurrency = currencyReaderOf(mapping, currency);
  const readReference = optionalReaderOf(mapping.reference);
  const readCounterparty = optionalReaderOf(mapping.counterparty);

  const txns = rows.map((row) => ({
    id: idOf(readId(row)),
    source,
    amount: readAmount(row),
    currency: readCurrency(row),
    date: readDate(row),
    ...present("reference", readReference(row)),
    ...present("counterparty", readCounterparty(row)),
    original: row,
  }));

  assertValidTxns(txns);
  return txns;
}
