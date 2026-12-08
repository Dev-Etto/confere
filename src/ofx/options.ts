import type { OfxTransaction } from "./statement.js";

/** Text encoding of an OFX file given as bytes. `"latin1"` also covers Windows-1252 (`CHARSET:1252`). */
export type OfxEncoding = "utf-8" | "latin1";

/** Options of `parseOfx`. */
export interface OfxOptions {
  /**
   * Encoding of the input when it is bytes (`Uint8Array` or `Buffer`).
   * Default: read from the file's header (`CHARSET:1252` and `ISO-8859-1`
   * are Latin-1; anything else is UTF-8). Ignored for text.
   */
  readonly encoding?: OfxEncoding;
}

/** Options of `fromOfx`. */
export interface FromOfxOptions extends OfxOptions {
  /** Name of the source, e.g. `"bank"`. */
  readonly source: string;

  /**
   * The reference of each transaction. Default: the `FITID`. Return
   * `undefined` for no reference, e.g. `(t) => t.referenceNumber`.
   */
  readonly reference?: (transaction: OfxTransaction) => string | undefined;
}
