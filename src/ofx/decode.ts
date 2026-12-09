import { decodeAnyText, decodeText } from "#encoding";
import type { OfxEncoding } from "./options.js";

/**
 * The OFX as text, in the given encoding, else UTF-8 when the bytes are valid
 * UTF-8 and Windows-1252 otherwise. The header is not trusted: many banks
 * declare `CHARSET:1252` and write UTF-8, while real Windows-1252 text is
 * almost never valid UTF-8 too.
 */
export function decode(input: string | Uint8Array, encoding: OfxEncoding | undefined): string {
  return encoding === undefined ? decodeAnyText(input) : decodeText(input, encoding);
}
