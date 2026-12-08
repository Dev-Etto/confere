import { decode } from "./decode.js";
import { OfxDocument } from "./document.js";
import { HINTS } from "./hints.js";
import type { OfxOptions } from "./options.js";
import type { OfxStatement } from "./statement.js";

const ENCODINGS: ReadonlySet<unknown> = new Set([undefined, "utf-8", "latin1"]);

/**
 * Reads the statements of an OFX file, version 1.x (SGML) or 2.x (XML), with
 * no dependencies. Amounts come in minor units of the statement's currency,
 * and dates as `YYYY-MM-DD`.
 *
 * @param input - The OFX as text, or as bytes (`Uint8Array` or `Buffer`).
 * @param options - The encoding of the bytes, when the header does not say it right.
 * @returns The bank (`STMTRS`) and credit card (`CCSTMTRS`) statements, in the order of the file.
 * @throws TypeError if the encoding is invalid.
 * @throws {@link ConfereError} `CONFERE_INVALID_OFX` if the file has no statement, or a transaction lacks a field or has an invalid date or amount.
 *
 * @example
 * ```ts
 * const [statement] = parseOfx(readFileSync("extrato.ofx"));
 * statement.transactions[0];
 * // { fitId: "20261201001", type: "CREDIT", date: "2026-12-01", amount: 123456, currency: "BRL", name: "PIX RECEBIDO" }
 * ```
 */
export function parseOfx(input: string | Uint8Array, options: OfxOptions = {}): OfxStatement[] {
  const { encoding } = options;
  if (!ENCODINGS.has(encoding)) {
    throw new TypeError(HINTS.invalidEncoding(encoding));
  }

  return new OfxDocument(decode(input, encoding)).statements();
}
