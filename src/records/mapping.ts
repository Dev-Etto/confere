/** Keys of `Row` whose values are assignable to `Value`; drives the autocomplete of a mapping. */
export type ColumnOf<Row, Value> = {
  [Key in keyof Row]-?: Row[Key] extends Value ? Key : never;
}[keyof Row];

/**
 * Where a {@link Txn} field comes from: a column of the row whose value has
 * the right type, or a function that computes it from the row.
 *
 * @typeParam Row - Type of the user's records.
 * @typeParam Value - Type the field needs.
 */
export type FieldSource<Row, Value> = ColumnOf<Row, Value> | ((row: Row) => Value);

type Optional<Value> = Value | null | undefined;

/**
 * How to build a transaction from one record.
 *
 * Each field takes a column name, checked against the type of the row (only
 * columns with a fitting type are accepted, and a missing column is a
 * compile error), or a function for anything that needs converting.
 *
 * @typeParam Row - Type of the user's records.
 *
 * @example
 * ```ts
 * const mapping: RecordMapping<PaymentRow> = {
 *   id: "id",
 *   amount: (row) => toMinor(row.valor, "BRL"),
 *   date: "paid_at",
 *   reference: "txid",
 * };
 * ```
 */
export interface RecordMapping<Row> {
  /** Unique id within the source. A numeric column is turned into text. */
  readonly id: FieldSource<Row, string | number>;

  /** Amount in the currency's minor unit, a safe integer. Use `toMinor` to convert major units. */
  readonly amount: FieldSource<Row, number>;

  /** Date as `YYYY-MM-DD`. */
  readonly date: FieldSource<Row, string>;

  /** ISO 4217 currency code. Optional when the options give one currency for every record. */
  readonly currency?: FieldSource<Row, string>;

  /** Shared reference, e.g. a Pix `txid`. `null` and `undefined` mean no reference. */
  readonly reference?: FieldSource<Row, Optional<string>>;

  /** Other party of the transaction. `null` and `undefined` mean unknown. */
  readonly counterparty?: FieldSource<Row, Optional<string>>;
}

/**
 * Options of `fromRecords`.
 */
export interface FromRecordsOptions {
  /** Name of the source every record comes from, e.g. `"ledger"` or `"bank"`. */
  readonly source: string;

  /** Currency of every record, when the mapping has no `currency` field. */
  readonly currency?: string;
}
