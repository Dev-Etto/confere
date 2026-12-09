import { assertCharacters, assertLayout } from "./assert-options.js";
import { decode } from "./decode.js";
import { detectDelimiter } from "./delimiter.js";
import { HINTS } from "./hints.js";
import { skipLines } from "./lines.js";
import type { CsvOptions, CsvRecord, CsvRecordOf } from "./options.js";
import { csvError, CsvTokenizer } from "./tokenizer.js";
import type { CsvRow } from "./tokenizer.js";

/** The records of a CSV and the line each one starts on. */
export interface CsvTable<Column extends string> {
  readonly records: CsvRecordOf<Column>[];
  readonly lines: number[];
  readonly columns: readonly Column[];
}

const DEFAULT_QUOTE = '"';
const FIRST_LINE = 1;

function firstRepeated(columns: readonly string[]): string | undefined {
  const seen = new Set<string>();
  return columns.find((column) => {
    const repeated = seen.has(column);
    seen.add(column);
    return repeated;
  });
}

function columnsOf(row: CsvRow | undefined): string[] {
  const columns = row?.fields.map((column) => column.trim()) ?? [];
  const repeated = firstRepeated(columns);
  if (row !== undefined && repeated !== undefined) {
    throw csvError(HINTS.duplicateColumn(row.line, repeated), HINTS.duplicateColumnHint);
  }

  return columns;
}

function recordOf<Column extends string>(columns: readonly Column[], row: CsvRow): CsvRecordOf<Column> {
  if (row.fields.length !== columns.length) {
    throw csvError(HINTS.fieldCount(row.line, row.fields.length, columns.length), HINTS.fieldCountHint);
  }

  return Object.fromEntries(columns.map((column, index) => [column, row.fields[index]])) as CsvRecordOf<Column>;
}

/** Reads a CSV into records, keeping the line of each one for error messages. */
export function readCsv<Column extends string>(input: string | Uint8Array, options: CsvOptions<Column>): CsvTable<Column> {
  const { delimiter, quote = DEFAULT_QUOTE, header = true, encoding = "utf-8", skipLines: skipped = 0 } = options;
  assertCharacters(delimiter, quote);
  assertLayout(header, encoding, skipped);

  const text = skipLines(decode(input, encoding), skipped);
  const rows = new CsvTokenizer(text, delimiter ?? detectDelimiter(text, quote), quote, FIRST_LINE + skipped).rows();
  const columns = header === true ? (columnsOf(rows.next().value) as Column[]) : header;
  const records: CsvRecordOf<Column>[] = [];
  const lines: number[] = [];
  for (const row of rows) {
    records.push(recordOf(columns, row));
    lines.push(row.line);
  }

  return { columns, records, lines };
}

/**
 * Parses a CSV into one record per line, keyed by column name, with no
 * dependencies. Values are kept as text: convert them in the mapping of
 * `fromRecords`, or use {@link fromCsv} to do both at once.
 *
 * Quoted fields may hold the delimiter, line breaks and doubled quotes
 * (RFC 4180). Blank lines are skipped, and the byte order mark that Excel
 * writes is removed. Every error says the line of the file it is on.
 *
 * @param input - The CSV as text, or as bytes (`Uint8Array` or `Buffer`) in the given `encoding`.
 * @param options - Delimiter, quote, header, encoding and lines to skip. See {@link CsvOptions}.
 * @returns The records, in the order of the file.
 * @throws TypeError if an option is invalid.
 * @throws `ConfereError` `CONFERE_INVALID_CSV` if the file cannot be read.
 *
 * @example
 * ```ts
 * parseCsv("data;valor\n03/12/2026;1.234,56\n");
 * // [{ data: "03/12/2026", valor: "1.234,56" }]
 *
 * parseCsv(readFileSync("extrato.csv"), { encoding: "latin1", skipLines: 3 });
 * ```
 */
export function parseCsv<Column extends string = string>(
  input: string | Uint8Array,
  options: CsvOptions<Column> = {},
): CsvRecord<Column>[] {
  return readCsv(input, options).records;
}
