import { ConfereError, ErrorCode } from "#errors";
import { quote } from "#validation";
import { captured } from "./decimal.js";
import type { DecimalNumber, MoneySource } from "./decimal.js";
import { HINTS } from "./hints.js";
import { inferNotation, localeNotation } from "./notation.js";
import type { MoneyNotation } from "./notation.js";

interface SignedNumber {
  readonly negative: boolean;
  readonly number: string;
}

const UNICODE_MINUS = "−";
const MINUS = "-";
const NO_SYMBOL = "";
/**
 * Letters, currency symbols, invisible format marks and spaces are allowed
 * only around the number (`"R$ 1.234,56"`, `"1,234.56 USD"`, `"-R$ 10"`), never
 * inside it, so `"12abc34"` is an error and not 1234.
 */
const SIGNED_NUMBER =
  /^[\p{L}\p{Sc}\p{Cf}\s]*(?<leading>-?)[\p{L}\p{Sc}\p{Cf}\s]*(?<number>\d(?:[^\p{L}\p{Sc}-]*\d)?)[\p{L}\p{Sc}\p{Cf}\s]*(?<trailing>-?)[\p{L}\p{Sc}\p{Cf}\s]*$/u;
/** Spaces inside the number group thousands, as the no-break spaces of `fr-FR`. */
const SPACES = /[\s\p{Cf}]+/gu;
const DIGITS = /^\d+$/;
/** Groups of three, or of two before the last three as in en-IN (`12,34,567`). */
const GROUPED_DIGITS = /^\d{1,3}(?:\D\d{2,3})*\D\d{3}$/;
const NOT_FOUND = -1;
const DECIMAL_DIGITS = 10;
const ASCII_ZERO = "0";

/**
 * The text with the locale's own digits written as ASCII ones: `ar-EG` writes
 * `٠٫٠١`, and `formatMoney` output must read back with the same locale.
 */
function withAsciiDigits(text: string, locale: string): string {
  const format = new Intl.NumberFormat(locale, { useGrouping: false });
  const digits = Array.from({ length: DECIMAL_DIGITS }, (_, digit) => format.format(digit));
  if (digits[0] === ASCII_ZERO) {
    return text;
  }

  return [...text].map((char) => {
    const digit = digits.indexOf(char);
    return digit === NOT_FOUND ? char : String(digit);
  }).join("");
}

function invalidText(source: MoneySource): ConfereError {
  return new ConfereError(ErrorCode.InvalidMoneyText, {
    message: HINTS.invalidText(quote(source.value), source.currency),
    hint: HINTS.moneyText,
  });
}

function readSigned(text: string, symbol: string, source: MoneySource): SignedNumber {
  const cleaned = (symbol === NO_SYMBOL ? text : text.replaceAll(symbol, NO_SYMBOL)).replaceAll(UNICODE_MINUS, MINUS);
  const groups = SIGNED_NUMBER.exec(cleaned)?.groups;
  if (groups === undefined) {
    throw invalidText(source);
  }

  const sign = captured(groups, "leading") + captured(groups, "trailing");
  if (sign.length > MINUS.length) {
    throw invalidText(source);
  }

  return { negative: sign === MINUS, number: captured(groups, "number") };
}

function splitOnce(text: string, separator: string): readonly [string, string] {
  const index = text.indexOf(separator);
  if (index === NOT_FOUND) {
    return [text, ""];
  }

  return [text.slice(0, index), text.slice(index + separator.length)];
}

function isWellGrouped(integer: string, group: string): boolean {
  const onlyDigitsAndGroups = integer.split(group).every((part) => DIGITS.test(part));

  return onlyDigitsAndGroups && (DIGITS.test(integer) || GROUPED_DIGITS.test(integer));
}

function isFraction(fraction: string): boolean {
  return fraction === "" || DIGITS.test(fraction);
}

function toDecimal(
  signed: SignedNumber,
  notation: MoneyNotation,
  source: MoneySource,
): DecimalNumber {
  const [integer, fraction] = splitOnce(signed.number.replace(SPACES, notation.group), notation.decimal);
  if (!isWellGrouped(integer, notation.group) || !isFraction(fraction)) {
    throw invalidText(source);
  }

  return { negative: signed.negative, integer: integer.replaceAll(notation.group, ""), fraction };
}

function parseLocalized(text: string, locale: string, source: MoneySource): DecimalNumber {
  const notation = localeNotation(locale, source.currency);

  return toDecimal(readSigned(withAsciiDigits(text, locale), notation.currency, source), notation, source);
}

function parseUnlocalized(text: string, source: MoneySource): DecimalNumber {
  const signed = readSigned(text, NO_SYMBOL, source);

  return toDecimal(signed, inferNotation(signed.number, source), source);
}

/**
 * Reads money text such as `"R$ 1.234,56"`. Symbols, letters and spaces are
 * dropped; the separators come from `locale`, or are inferred without one.
 */
export function parseMoneyText(text: string, source: MoneySource, locale?: string): DecimalNumber {
  return locale === undefined
    ? parseUnlocalized(text, source)
    : parseLocalized(text, locale, source);
}
