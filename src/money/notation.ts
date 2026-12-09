import { ConfereError, ErrorCode } from "#errors";
import { quote } from "#validation";
import type { MoneySource } from "./decimal.js";
import { HINTS } from "./hints.js";

/** How a text writes money; keys follow `Intl.NumberFormatPart` types, `currency` being the symbol to remove. */
export interface MoneyNotation {
  readonly decimal: string;
  readonly group: string;
  readonly currency: string;
}

const NO_SYMBOL = "";
const DOT_DECIMAL: MoneyNotation = { decimal: ".", group: ",", currency: NO_SYMBOL };
const COMMA_DECIMAL: MoneyNotation = swapped(DOT_DECIMAL);
const NOTATION_PARTS: ReadonlySet<string> = new Set(["decimal", "group", "currency"]);

/** Large enough to be grouped in every locale, including those that only group from five digits (e.g. `es`). */
const PROBE_VALUE = 1_234_567.5;
/** Forces a decimal part even for currencies without one (e.g. JPY). */
const PROBE_FRACTION_DIGITS = 1;

/** A lone separator before exactly three digits: `"1.234"` is 1234 in pt-BR and 1.234 in en-US. */
const AMBIGUOUS_SEPARATOR = /^[1-9]\d{0,2}(?<separator>[.,])\d{3}$/;

function swapped(notation: MoneyNotation): MoneyNotation {
  return { ...notation, decimal: notation.group, group: notation.decimal };
}

function isRepeated(text: string, separator: string): boolean {
  return text.indexOf(separator) !== text.lastIndexOf(separator);
}

/** Building an `Intl.NumberFormat` costs far more than reading a text, so each notation is kept per locale and currency. */
const notations = new Map<string, MoneyNotation>();

/** Reads the separators from the locale's currency formatting, which may differ from its plain number formatting. */
export function localeNotation(locale: string, currency: string): MoneyNotation {
  const key = `${locale}|${currency}`;
  const cached = notations.get(key);
  if (cached !== undefined) {
    return cached;
  }

  const notation = readNotation(locale, currency);
  notations.set(key, notation);
  return notation;
}

function readNotation(locale: string, currency: string): MoneyNotation {
  const parts = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: PROBE_FRACTION_DIGITS,
    maximumFractionDigits: PROBE_FRACTION_DIGITS,
  }).formatToParts(PROBE_VALUE);

  const notation = parts
    .filter((part) => NOTATION_PARTS.has(part.type))
    .map((part) => [part.type, part.value] as const);

  return { ...DOT_DECIMAL, ...Object.fromEntries(notation) };
}

/**
 * Without a locale, the last of `.` and `,` is the decimal separator, unless it
 * repeats (`"1.234.567"`), in which case it groups thousands.
 */
export function inferNotation(number: string, source: MoneySource): MoneyNotation {
  const ambiguous = AMBIGUOUS_SEPARATOR.exec(number)?.groups;
  if (ambiguous !== undefined) {
    throw new ConfereError(ErrorCode.AmbiguousMoneyText, {
      message: HINTS.ambiguousDetail(quote(source.value), quote(ambiguous.separator)),
      hint: HINTS.ambiguous,
    });
  }

  const dotIsLast =
    number.lastIndexOf(DOT_DECIMAL.decimal) > number.lastIndexOf(COMMA_DECIMAL.decimal);
  const last = dotIsLast ? DOT_DECIMAL : COMMA_DECIMAL;

  return isRepeated(number, last.decimal) ? swapped(last) : last;
}
