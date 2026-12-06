/** `YYYY-MM-DD` with month 01–12 and day 01–31; the day is checked against the month below. */
const DATE_FORMAT = /^(?<year>\d{4})-(?<month>0[1-9]|1[0-2])-(?<day>0[1-9]|[12]\d|3[01])$/;

const FEBRUARY = 2;
const APRIL = 4;
const JUNE = 6;
const SEPTEMBER = 9;
const NOVEMBER = 11;

const LONG_MONTH_DAYS = 31;
const SHORT_MONTH_DAYS = 30;
const FEBRUARY_DAYS = 28;
const LEAP_FEBRUARY_DAYS = 29;

/** Months with 30 days. */
const SHORT_MONTHS: ReadonlySet<number> = new Set([APRIL, JUNE, SEPTEMBER, NOVEMBER]);

/** Gregorian leap year cycle: every 4 years, except centuries, except every 400 years. */
const LEAP_CYCLE = 4;
const CENTURY = 100;
const LEAP_CENTURY_CYCLE = 400;

/**
 * Checks whether a value is divisible by another.
 *
 * @param value - The dividend.
 * @param divisor - The divisor.
 * @returns `true` if `value` is a multiple of `divisor`.
 */
function isMultipleOf(value: number, divisor: number): boolean {
  return value % divisor === 0;
}

/**
 * Checks whether a year is a leap year in the Gregorian calendar.
 *
 * @param year - The year, e.g. `2028`.
 * @returns `true` if February has 29 days in that year.
 */
function isLeapYear(year: number): boolean {
  if (isMultipleOf(year, LEAP_CENTURY_CYCLE)) {
    return true;
  }

  return isMultipleOf(year, LEAP_CYCLE) && !isMultipleOf(year, CENTURY);
}

/**
 * Returns the number of days in a month.
 *
 * @param year - The year, e.g. `2026`.
 * @param month - The month, from `1` (January) to `12` (December).
 * @returns The number of days, e.g. `29` for February 2028.
 */
function daysInMonth(year: number, month: number): number {
  if (month === FEBRUARY) {
    return isLeapYear(year) ? LEAP_FEBRUARY_DAYS : FEBRUARY_DAYS;
  }

  return SHORT_MONTHS.has(month) ? SHORT_MONTH_DAYS : LONG_MONTH_DAYS;
}

/**
 * Checks whether a value is a real calendar date in `YYYY-MM-DD` format.
 *
 * Rejects other formats (`03/12/2026`), timestamps (`2026-12-03T10:00:00Z`)
 * and dates that do not exist (`2026-02-29`, `2026-04-31`). Uses plain
 * arithmetic, with no `Date` object and no time zone involved.
 *
 * @param value - The value to check.
 * @returns `true` if the value is a valid `YYYY-MM-DD` date.
 *
 * @example
 * ```ts
 * isValidDate("2028-02-29"); // true (leap year)
 * isValidDate("2026-02-29"); // false
 * isValidDate("03/12/2026"); // false
 * ```
 */
export function isValidDate(value: unknown): value is string {
  if (typeof value !== "string") {
    return false;
  }

  const groups = DATE_FORMAT.exec(value)?.groups;
  if (groups === undefined) {
    return false;
  }

  const year = Number(groups.year);
  const month = Number(groups.month);
  const day = Number(groups.day);

  return day <= daysInMonth(year, month);
}
