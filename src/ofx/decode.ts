import { decodeAnyText, decodeText } from "#encoding";
import type { OfxEncoding } from "./options.js";

const HEADER_SIZE = 512;
const LATIN1_HEADER = /CHARSET:\s*(?:1252|ISO-8859-1)|encoding=["']?(?:ISO-8859-1|windows-1252)/i;
const UTF8_HEADER = /ENCODING:\s*UTF-?8|encoding=["']?UTF-?8/i;

function declaredEncoding(bytes: Uint8Array): OfxEncoding | undefined {
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, HEADER_SIZE));
  if (LATIN1_HEADER.test(header)) {
    return "latin1";
  }

  return UTF8_HEADER.test(header) ? "utf-8" : undefined;
}

/**
 * The OFX as text, in the given encoding, else the one its header declares,
 * else UTF-8 when the bytes are valid UTF-8 and Windows-1252 otherwise.
 */
export function decode(input: string | Uint8Array, encoding: OfxEncoding | undefined): string {
  const declared = encoding ?? (typeof input === "string" ? undefined : declaredEncoding(input));
  return declared === undefined ? decodeAnyText(input) : decodeText(input, declared);
}
