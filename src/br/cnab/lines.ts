import type { CnabEncoding } from "./options.js";

/** One line of a CNAB file and its number, counted from 1. */
export interface CnabLine {
  readonly text: string;
  readonly number: number;
}

const LINE_BREAK = /\r\n|\r|\n/;
const FIRST_LINE = 1;

/** The lines of the file that are not blank, so trailing blank lines and CRLF or LF endings all read the same. */
export function linesOf(input: string | Uint8Array, encoding: CnabEncoding): CnabLine[] {
  const text = typeof input === "string" ? input : new TextDecoder(encoding).decode(input);
  return text
    .split(LINE_BREAK)
    .map((line, index) => ({ text: line, number: index + FIRST_LINE }))
    .filter((line) => line.text.trim() !== "");
}
