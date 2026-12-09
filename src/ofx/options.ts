import type { OfxTransaction } from "./statement.js";

import type { TextEncoding } from "#encoding";

/** Text encoding of an OFX file given as bytes. `"latin1"` also covers Windows-1252 (`CHARSET:1252`). */
export type OfxEncoding = TextEncoding;

/** Options of `parseOfx`. */
export interface OfxOptions {
  /**
   * Encoding of the input when it is bytes (`Uint8Array` or `Buffer`).
   * Default: UTF-8 when the bytes are valid UTF-8, and Latin-1 otherwise,
   * whatever the header declares, because many banks declare `CHARSET:1252`
   * and write UTF-8. A UTF-8 byte order mark always wins. Ignored for text.
   */
  readonly encoding?: OfxEncoding;
}

/** Options of `fromOfx`. */
export interface FromOfxOptions extends OfxOptions {
  /** Name of the source, e.g. `"bank"`. */
  readonly source: string;

  /**
   * The reference of each transaction. Default: the `FITID`, unless another
   * transaction of the file repeats it. Return
   * `undefined` for no reference, e.g. `(t) => t.referenceNumber`.
   */
  readonly reference?: (transaction: OfxTransaction) => string | undefined;

  /**
   * The id of each transaction, unique in the source. Default: the `FITID`,
   * with `#2`, `#3`... when the bank repeats it, or the date when it is
   * missing. When a file has more than one account, combine fields, e.g.
   * `(t) => \`${t.accountId}:${t.fitId}\``.
   */
  readonly id?: (transaction: OfxTransaction) => string;
}
