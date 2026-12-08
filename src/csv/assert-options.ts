import { HINTS } from "./hints.js";
import type { CsvEncoding } from "./options.js";

const ENCODINGS: ReadonlySet<unknown> = new Set<CsvEncoding>(["utf-8", "latin1"]);
const LINE_BREAK_CHARACTERS: ReadonlySet<string> = new Set(["\r", "\n"]);
const ONE_CHARACTER = 1;

function isCharacter(value: unknown): value is string {
  return typeof value === "string" && value.length === ONE_CHARACTER && !LINE_BREAK_CHARACTERS.has(value);
}

/** Throws a `TypeError` for an option that is not a single character, as the quote and delimiter must be. */
export function assertCharacters(delimiter: unknown, quote: unknown): void {
  if (!isCharacter(quote)) {
    throw new TypeError(HINTS.invalidQuote(quote));
  }

  if (delimiter !== undefined && (!isCharacter(delimiter) || delimiter === quote)) {
    throw new TypeError(HINTS.invalidDelimiter(delimiter));
  }
}

/** Throws a `TypeError` for an invalid `header`, `encoding` or `skipLines`. */
export function assertLayout(header: unknown, encoding: unknown, skipLines: unknown): void {
  if (header !== true && !isColumnList(header)) {
    throw new TypeError(HINTS.invalidHeader);
  }

  if (!ENCODINGS.has(encoding)) {
    throw new TypeError(HINTS.invalidEncoding(encoding));
  }

  if (!Number.isSafeInteger(skipLines) || (skipLines as number) < 0) {
    throw new TypeError(HINTS.invalidSkipLines(skipLines));
  }
}

function isColumnList(header: unknown): boolean {
  return (
    Array.isArray(header) &&
    header.every((column) => typeof column === "string") &&
    new Set(header).size === header.length
  );
}
