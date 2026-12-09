import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const EN = {
  invalidDelimiter: (delimiter: unknown) =>
    `parseCsv: delimiter must be one character other than the quote and line breaks, got ${JSON.stringify(delimiter)}.`,
  invalidQuote: (quote: unknown) =>
    `parseCsv: quote must be one character other than a line break, got ${JSON.stringify(quote)}.`,
  invalidHeader: 'parseCsv: header must be true or a list of distinct column names, e.g. ["date", "amount"].',
  invalidEncoding: (encoding: unknown) =>
    `parseCsv: encoding must be "utf-8" or "latin1", got ${JSON.stringify(encoding)}.`,
  invalidSkipLines: (skipLines: unknown) =>
    `parseCsv: skipLines must be a non-negative integer, got ${JSON.stringify(skipLines)}.`,
  notUtf8: "the CSV is not valid UTF-8.",
  notUtf8Hint: 'Files exported by Excel or by Brazilian banks are often Latin-1: pass { encoding: "latin1" }.',
  unclosedQuote: (line: number) => `line ${line}: a quoted field is never closed.`,
  unclosedQuoteHint: "Close the quote, and write a quote inside a quoted field twice, e.g. \"say \"\"hi\"\"\".",
  textAfterQuote: (line: number) => `line ${line}: there is text after the closing quote of a field.`,
  textAfterQuoteHint: "A quoted field ends at its closing quote: put the whole value inside the quotes.",
  fieldCount: (line: number, fields: number, columns: number) =>
    `line ${line} has ${fields} field${fields === 1 ? "" : "s"}, but the header has ${columns}.`,
  fieldCountHint: "Check the delimiter, and quote values that contain it.",
  duplicateColumn: (line: number, column: string) =>
    `line ${line}: the column ${JSON.stringify(column)} appears more than once in the header.`,
  duplicateColumnHint: "Rename one of the columns, or pass the names with { header: [...] } and skipLines: 1.",
  unknownColumn: (field: string, column: string, columns: readonly string[]) =>
    `the mapping reads ${field} from the column ${JSON.stringify(column)}, but the CSV has no such column. Its columns are: ${columns.map((name) => JSON.stringify(name)).join(", ")}.`,
  unknownColumnHint: "Use the column name exactly as it is in the header, or pass the names with { header: [...] }.",
  atLine: (line: number, detail: string) => `line ${line}: ${detail}`,
  mappingFailedHint: "The mapping threw while reading this line. Check the value in the file.",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("csv.hints", { en: EN, "pt-BR": PT_BR, es: ES });
