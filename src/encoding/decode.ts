/** Text encodings of the files confere reads. `"latin1"` also covers Windows-1252, the "ANSI" of Excel and of most Brazilian banks. */
export type TextEncoding = "utf-8" | "latin1";

const UTF8 = "utf-8";
const UTF8_BOM = [0xef, 0xbb, 0xbf] as const;
const BYTE_ORDER_MARK = "﻿";

function hasUtf8Bom(bytes: Uint8Array): boolean {
  return UTF8_BOM.every((byte, index) => bytes[index] === byte);
}

/**
 * Decodes bytes in `encoding`, or as UTF-8 when they start with its byte
 * order mark, whatever was asked: the mark only exists in UTF-8. With
 * `fatal`, invalid UTF-8 throws instead of turning into `�`. The byte order
 * mark is removed from text too.
 */
export function decodeText(input: string | Uint8Array, encoding: TextEncoding, fatal = false): string {
  if (typeof input === "string") {
    return input.startsWith(BYTE_ORDER_MARK) ? input.slice(BYTE_ORDER_MARK.length) : input;
  }

  const bom = hasUtf8Bom(input);
  const bytes = bom ? input.subarray(UTF8_BOM.length) : input;
  return new TextDecoder(bom ? UTF8 : encoding, { fatal, ignoreBOM: true }).decode(bytes);
}

/** Decodes as UTF-8 when the bytes are valid UTF-8, and as Windows-1252 otherwise, for files that do not say. */
export function decodeAnyText(input: string | Uint8Array): string {
  try {
    return decodeText(input, UTF8, true);
  } catch {
    return decodeText(input, "latin1");
  }
}
