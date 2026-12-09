import { decodeText } from "#encoding";
import type { CnabEncoding } from "./options.js";

/** One line of a CNAB file and its number, counted from 1. */
export interface CnabLine {
  readonly text: string;
  readonly number: number;
}

const LINE_BREAK = /\r\n|\r|\n/;
const SUBSTITUTE = 0x1a;
/** The end-of-file mark (Ctrl-Z) that old DOS systems still write at the end of bank files. */
const DOS_END_OF_FILE = String.fromCharCode(SUBSTITUTE);
const FIRST_LINE = 1;

/** The lines of the file that are not blank, so trailing blank lines and CRLF or LF endings all read the same. */
export function linesOf(input: string | Uint8Array, encoding: CnabEncoding): CnabLine[] {
  const text = decodeText(input, encoding).replaceAll(DOS_END_OF_FILE, "");
  return text
    .split(LINE_BREAK)
    .map((line, index) => ({ text: line, number: index + FIRST_LINE }))
    .filter((line) => line.text.trim() !== "");
}
