import { decodeText } from "#encoding";
import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import type { CsvEncoding } from "./options.js";

/** The CSV as text: invalid UTF-8 is an error, not a column of `�`, and the byte order mark Excel writes is removed. */
export function decode(input: string | Uint8Array, encoding: CsvEncoding): string {
  try {
    return decodeText(input, encoding, true);
  } catch (cause) {
    throw new ConfereError(ErrorCode.InvalidCsv, { message: HINTS.notUtf8, hint: HINTS.notUtf8Hint, cause });
  }
}
