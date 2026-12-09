import { ConfereError, ErrorCode } from "#errors";
import { HINTS } from "./hints.js";
import { countLineBreaks } from "./lines.js";
import { escapeRegExp } from "./pattern.js";

/** The fields of one row and the line it starts on. */
export interface CsvRow {
  readonly fields: readonly string[];
  readonly line: number;
}

const NOT_FOUND = -1;
const BLANK = "";
const LINE_BREAKS: ReadonlySet<string> = new Set(["\r\n", "\r", "\n"]);

/**
 * Splits a CSV into rows in one pass, RFC 4180 style: quoted fields may hold
 * the delimiter, line breaks and doubled quotes. A quote inside an unquoted
 * field is kept as text. Blank lines are skipped.
 */
export class CsvTokenizer {
  readonly #text: string;
  readonly #delimiter: string;
  readonly #quote: string;
  readonly #escapedQuote: string;
  readonly #plain: RegExp;
  readonly #end: RegExp;
  #position = 0;
  #line: number;

  /** Reads `text`, whose first line is line `firstLine` of the file. */
  constructor(text: string, delimiter: string, quote: string, firstLine: number) {
    const d = escapeRegExp(delimiter);
    this.#text = text;
    this.#delimiter = delimiter;
    this.#quote = quote;
    this.#escapedQuote = quote + quote;
    this.#plain = new RegExp(`[^${d}\\r\\n]*`, "y");
    this.#end = new RegExp(`${d}|\\r\\n|\\r|\\n|$`, "y");
    this.#line = firstLine;
  }

  /** The rows that are not blank, in order. */
  *rows(): Generator<CsvRow, undefined> {
    while (this.#position < this.#text.length) {
      const row = this.#readRow();
      if (!isBlank(row.fields)) {
        yield row;
      }
    }
  }

  #readRow(): CsvRow {
    const line = this.#line;
    const fields: string[] = [];
    let end: string;
    do {
      fields.push(this.#readField());
      end = this.#readEnd();
    } while (end === this.#delimiter);

    return { fields, line };
  }

  #readField(): string {
    return this.#text.startsWith(this.#quote, this.#position) ? this.#readQuoted() : this.#readPlain();
  }

  /** The pattern accepts an empty field, so it always matches. */
  #readPlain(): string {
    this.#plain.lastIndex = this.#position;
    const [value] = this.#plain.exec(this.#text) as RegExpExecArray;
    this.#position = this.#plain.lastIndex;
    return value;
  }

  #readQuoted(): string {
    const start = this.#position + this.#quote.length;
    const close = this.#closingQuote(start);
    if (close === NOT_FOUND) {
      throw csvError(HINTS.unclosedQuote(this.#line), HINTS.unclosedQuoteHint);
    }

    const raw = this.#text.slice(start, close);
    this.#position = close + this.#quote.length;
    this.#line += countLineBreaks(raw);
    return raw.replaceAll(this.#escapedQuote, this.#quote);
  }

  #closingQuote(from: number): number {
    let at = this.#text.indexOf(this.#quote, from);
    while (at !== NOT_FOUND && this.#text.startsWith(this.#escapedQuote, at)) {
      at = this.#text.indexOf(this.#quote, at + this.#escapedQuote.length);
    }

    return at;
  }

  #readEnd(): string {
    this.#end.lastIndex = this.#position;
    const match = this.#end.exec(this.#text);
    if (match === null) {
      throw csvError(HINTS.textAfterQuote(this.#line), HINTS.textAfterQuoteHint);
    }

    const [end] = match;
    this.#position = this.#end.lastIndex;
    this.#line += LINE_BREAKS.has(end) ? 1 : 0;
    return end;
  }
}

function isBlank(fields: readonly string[]): boolean {
  return fields.length === 1 && fields[0] === BLANK;
}

/** A `CONFERE_INVALID_CSV` error. */
export function csvError(message: string, hint: string): ConfereError {
  return new ConfereError(ErrorCode.InvalidCsv, { message, hint });
}
