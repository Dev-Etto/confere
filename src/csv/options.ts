import type { FromRecordsOptions } from "#records";

import type { TextEncoding } from "#encoding";

/** Text encoding of a CSV given as bytes. `"latin1"` also covers Windows-1252, the "ANSI" of Excel exports. */
export type CsvEncoding = TextEncoding;

/**
 * One row of a CSV, keyed by column name. Every value is the text of the
 * cell, untouched: convert amounts with `toMinor` and dates in the mapping.
 *
 * @typeParam Column - The column names, when known.
 */
export type CsvRecord<Column extends string = string> = Readonly<Record<Column, string>>;

/** {@link CsvRecord} as a conditional type, so that TypeScript takes the columns from the header and never from a mapping. */
export type CsvRecordOf<Column extends string> = [Column] extends [string] ? CsvRecord<Column> : never;

/**
 * Options of `parseCsv`.
 *
 * @typeParam Column - The column names, when known.
 */
export interface CsvOptions<Column extends string = string> {
  /**
   * The field separator, one character. Default: detected from the first
   * line, among `;`, tab, `,` and `|` (`,` when none appears; `;` on a tie
   * with `,`, as in `1;10,50`).
   */
  readonly delimiter?: string;

  /** The quote character, one character. A quote inside a quoted field is written twice. Default: `"`. */
  readonly quote?: string;

  /**
   * `true` when the first line has the column names, or the names of the
   * columns when the file has no header line. Default: `true`.
   */
  readonly header?: true | readonly Column[];

  /** Encoding of the input when it is bytes (`Uint8Array` or `Buffer`). Ignored for text. Default: `"utf-8"`. */
  readonly encoding?: CsvEncoding;

  /** How many lines to skip before the header, e.g. the account details at the top of a bank export. Default: `0`. */
  readonly skipLines?: number;
}

/**
 * Options of `fromCsv`: how to read the CSV, plus the source name and the
 * currency of `fromRecords`.
 *
 * @typeParam Column - The column names, when known.
 */
export interface FromCsvOptions<Column extends string = string> extends CsvOptions<Column>, FromRecordsOptions {}
