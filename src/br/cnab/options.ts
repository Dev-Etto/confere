import type { TextEncoding } from "#encoding";
import type { CnabLayout } from "./layout.js";
import type { CnabRecord } from "./record.js";

/** Text encoding of a CNAB file given as bytes. CNAB files are ASCII or Latin-1, so `"latin1"` is the default. */
export type CnabEncoding = TextEncoding;

/** Options of `parseCnab`. */
export interface CnabOptions {
  /**
   * More layouts, tried before the ones confere ships, e.g. for a bank
   * confere does not know yet. The first one with the file's width and bank
   * code reads it. Default: none.
   */
  readonly layouts?: readonly CnabLayout[];

  /** Encoding of the input when it is bytes (`Uint8Array` or `Buffer`). Ignored for text. Default: `"latin1"`. */
  readonly encoding?: CnabEncoding;
}

/** Options of `fromCnab`. */
export interface FromCnabOptions extends CnabOptions {
  /** Name of the source, e.g. `"bank"`. */
  readonly source: string;

  /**
   * The reference of each transaction. Default: the `nossoNumero`. Return
   * `undefined` for no reference, e.g. `(record) => record.seuNumero`.
   */
  readonly reference?: (record: CnabRecord) => string | undefined;
}
