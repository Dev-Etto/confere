import { ConfereError, ErrorCode } from "#errors";
import type { Txn } from "#model";
import { fromRecords } from "#records";
import type { RecordMapping } from "#records";
import { HINTS } from "./hints.js";
import type { CsvRecord, FromCsvOptions, CsvRecordOf } from "./options.js";
import { readCsv } from "./parse-csv.js";
import type { CsvTable } from "./parse-csv.js";

function detailOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function atLine(error: unknown, line: number): ConfereError {
  if (error instanceof ConfereError) {
    return new ConfereError(error.code, { message: HINTS.atLine(line, error.detail), hint: error.hint, cause: error });
  }

  return new ConfereError(ErrorCode.InvalidCsv, {
    message: HINTS.atLine(line, detailOf(error)),
    hint: HINTS.mappingFailedHint,
    cause: error,
  });
}

/** Wraps a mapping function so that an error names the line of the record; the line is looked up only on failure. */
function withLine<Column extends string, Value>(
  read: (record: CsvRecordOf<Column>) => Value,
  { records, lines }: CsvTable<Column>,
): (record: CsvRecordOf<Column>) => Value {
  return (record) => {
    try {
      return read(record);
    } catch (error) {
      throw atLine(error, lines[records.indexOf(record)] as number);
    }
  };
}

function withLines<Column extends string>(
  mapping: RecordMapping<CsvRecordOf<Column>>,
  table: CsvTable<Column>,
): RecordMapping<CsvRecordOf<Column>> {
  const fields = Object.entries(mapping).map(([field, source]: [string, unknown]) => [
    field,
    typeof source === "function" ? withLine(source as (record: CsvRecordOf<Column>) => unknown, table) : source,
  ]);

  return Object.fromEntries(fields) as RecordMapping<CsvRecordOf<Column>>;
}

/** A column name in the mapping that the file does not have would silently leave the field empty in every transaction. */
function assertMappedColumns(mapping: object, columns: readonly string[]): void {
  const known = new Set(columns);
  const unknown = Object.entries(mapping).find(([, source]) => typeof source === "string" && !known.has(source));
  if (unknown === undefined) {
    return;
  }

  const [field, column] = unknown as [string, string];
  throw new ConfereError(ErrorCode.InvalidCsv, {
    message: HINTS.unknownColumn(field, column, columns),
    hint: HINTS.unknownColumnHint,
  });
}

/**
 * Reads a CSV straight into transactions: {@link parseCsv} followed by
 * `fromRecords`, with each record kept in `txn.original`.
 *
 * Columns hold text, so `amount` is a function that converts it, usually
 * with `toMinor` (`confere/br` reads `"1.234,56"` the Brazilian way). An error
 * thrown by the mapping is rethrown with the line of the file it came from.
 *
 * @param input - The CSV as text, or as bytes in the given `encoding`.
 * @param mapping - Where each field comes from, as in `fromRecords`.
 * @param options - How to read the CSV, the source name and the currency.
 * @returns One transaction per line, in the order of the file.
 * @throws TypeError if an option is invalid.
 * @throws `ConfereError` `CONFERE_INVALID_CSV` if the file cannot be read, or the error of the mapping, at its line.
 *
 * @example
 * ```ts
 * import { readFileSync } from "node:fs";
 * import { fromCsv } from "confere/csv";
 * import { toMinor } from "confere/br";
 *
 * const bank = fromCsv<"data" | "documento" | "valor">(
 *   readFileSync("extrato.csv"),
 *   {
 *     id: "documento",
 *     amount: (row) => toMinor(row.valor),
 *     date: (row) => row.data.split("/").reverse().join("-"),
 *   },
 *   { source: "bank", currency: "BRL", encoding: "latin1" },
 * );
 * ```
 */
export function fromCsv<Column extends string = string>(
  input: string | Uint8Array,
  mapping: RecordMapping<CsvRecordOf<Column>>,
  options: FromCsvOptions<Column>,
): Txn<CsvRecord<Column>>[] {
  const table = readCsv(input, options);
  assertMappedColumns(mapping, table.columns);
  return fromRecords(table.records, withLines(mapping, table), options);
}
