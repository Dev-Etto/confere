import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import type { CsvEncoding } from "./options.js";

const BYTE_ORDER_MARK = "﻿";

function decodeBytes(bytes: Uint8Array, encoding: CsvEncoding): string {
  try {
    return new TextDecoder(encoding, { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (cause) {
    throw new ConfereError(ErrorCode.InvalidCsv, { message: HINTS.notUtf8, hint: HINTS.notUtf8Hint, cause });
  }
}

/** The CSV as text, without the byte order mark that Excel writes at the start of UTF-8 files. */
export function decode(input: string | Uint8Array, encoding: CsvEncoding): string {
  const text = typeof input === "string" ? input : decodeBytes(input, encoding);
  return text.startsWith(BYTE_ORDER_MARK) ? text.slice(BYTE_ORDER_MARK.length) : text;
}
