import { ConfereError, ErrorCode } from "#errors";
import { isValidDate } from "#validation";
import { HINTS } from "./hints.js";
import { DATE_FIELDS, MONEY_FIELDS } from "./layout.js";
import type { CnabPosition, CnabSegment } from "./layout.js";
import type { CnabLine } from "./lines.js";

/** The value of a field, converted by its kind. */
export type CnabValue = string | number;

type Reader = (raw: string, line: number, field: string) => CnabValue | undefined;

const DIGITS = /^\d+$/;
const ZEROS = /^0+$/;
const DATE = /^(?<day>\d{2})(?<month>\d{2})(?<year>\d{4}|\d{2})$/;
const SHORT_YEAR_LENGTH = 2;
const CENTURY = "20";
const FIRST_POSITION = 1;

/** A `CONFERE_INVALID_CNAB` error. */
export function cnabError(message: string, hint: string): ConfereError {
  return new ConfereError(ErrorCode.InvalidCnab, { message, hint });
}

/** The text at a position counted from 1, both ends included. */
export function sliceAt(text: string, [start, end]: CnabPosition): string {
  return text.slice(start - FIRST_POSITION, end);
}

/** Whether the line has the given text at each position. */
export function matches(match: Readonly<Record<number, string>>, text: string): boolean {
  return Object.entries(match).every(([position, value]) => text.startsWith(value, Number(position) - FIRST_POSITION));
}

function readText(raw: string): string | undefined {
  const text = raw.trim();
  return text === "" ? undefined : text;
}

function readMoney(raw: string, line: number, field: string): number | undefined {
  const digits = raw.trim();
  if (digits === "") {
    return undefined;
  }

  if (!DIGITS.test(digits)) {
    throw cnabError(HINTS.invalidMoney(line, field, raw), HINTS.invalidMoneyHint);
  }

  return Number(digits);
}

function readDate(raw: string, line: number, field: string): string | undefined {
  const digits = raw.trim();
  if (digits === "" || ZEROS.test(digits)) {
    return undefined;
  }

  const { day, month, year = "" } = DATE.exec(digits)?.groups ?? {};
  const date = `${year.length === SHORT_YEAR_LENGTH ? CENTURY : ""}${year}-${month}-${day}`;
  if (!isValidDate(date)) {
    throw cnabError(HINTS.invalidDate(line, field, raw), HINTS.invalidDateHint);
  }

  return date;
}

function readerOf(field: string): Reader {
  if (DATE_FIELDS.has(field)) {
    return readDate;
  }

  return MONEY_FIELDS.has(field) ? readMoney : readText;
}

/** The fields of a segment in a line, converted; blank fields are left out. */
export function readSegment(segment: CnabSegment, line: CnabLine): Record<string, CnabValue> {
  const values = Object.entries(segment.fields).map(([field, position]) => [
    field,
    readerOf(field)(sliceAt(line.text, position), line.number, field),
  ]);

  return Object.fromEntries(values.filter(([, value]) => value !== undefined));
}
