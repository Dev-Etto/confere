import type { OfxEncoding } from "./options.js";

const BYTE_ORDER_MARK = "﻿";
const HEADER_SIZE = 512;
const LATIN1_HEADER = /CHARSET:\s*1252|encoding=["']?(?:ISO-8859-1|windows-1252)|CHARSET:\s*ISO-8859-1/i;

function encodingOf(bytes: Uint8Array): OfxEncoding {
  const header = new TextDecoder("latin1").decode(bytes.subarray(0, HEADER_SIZE));
  return LATIN1_HEADER.test(header) ? "latin1" : "utf-8";
}

/** The OFX as text, decoded with the given encoding or the one its header declares. */
export function decode(input: string | Uint8Array, encoding: OfxEncoding | undefined): string {
  const text =
    typeof input === "string" ? input : new TextDecoder(encoding ?? encodingOf(input), { ignoreBOM: true }).decode(input);
  return text.startsWith(BYTE_ORDER_MARK) ? text.slice(BYTE_ORDER_MARK.length) : text;
}
