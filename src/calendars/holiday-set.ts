import { isValidDate } from "#validation";
import { HINTS } from "./hints.js";
import type { Holiday, MovableHoliday, RecurringHoliday } from "./holiday.js";
import { pad } from "./pad.js";

/** A leap year, so February 29 counts as a day that exists. */
const LEAP_YEAR = 2000;
const MONTH_DAY_START = "YYYY-".length;
const YEAR_LENGTH = "YYYY".length;

const monthDayOf = (month: number, day: number) => `${pad(month)}-${pad(day)}`;

function isRecurring(holiday: Holiday): holiday is RecurringHoliday {
  return typeof holiday === "object" && holiday !== null;
}

function assertRecurring(holiday: RecurringHoliday): void {
  const { month, day } = holiday;
  const isInteger = Number.isInteger(month) && Number.isInteger(day);

  if (!isInteger || !isValidDate(`${LEAP_YEAR}-${monthDayOf(month, day)}`)) {
    throw new TypeError(HINTS.invalidRecurring(holiday));
  }
}

function assertHoliday(holiday: unknown): asserts holiday is Holiday {
  if (typeof holiday === "function") {
    return;
  }

  if (typeof holiday === "string") {
    assertDate("CustomCalendar", holiday);
    return;
  }

  if (typeof holiday !== "object" || holiday === null) {
    throw new TypeError(HINTS.invalidHoliday(holiday));
  }

  assertRecurring(holiday as RecurringHoliday);
}

/** Calendars are configuration, so a bad date is a `TypeError`, like other invalid options. */
export function assertDate(where: string, date: unknown): asserts date is string {
  if (!isValidDate(date)) {
    throw new TypeError(HINTS.invalidDate(where, date));
  }
}

/** Same holiday: equal dates, equal month and day, or the very same rule. */
export function isSameHoliday(a: Holiday, b: Holiday): boolean {
  if (isRecurring(a) && isRecurring(b)) {
    return a.month === b.month && a.day === b.day;
  }

  return a === b;
}

/**
 * The holidays of a calendar, indexed for O(1) lookups: dates and month-days
 * in sets, and each movable rule's dates computed once per year.
 */
export class HolidaySet {
  readonly #dates = new Set<string>();
  readonly #monthDays = new Set<string>();
  readonly #rules: MovableHoliday[] = [];
  readonly #exceptions: ReadonlySet<string>;
  readonly #ruleDatesByYear = new Map<number, ReadonlySet<string>>();

  /** Throws a `TypeError` for an invalid holiday or exception. */
  constructor(holidays: readonly Holiday[], exceptions: readonly string[]) {
    for (const holiday of holidays) {
      assertHoliday(holiday);
      this.#index(holiday);
    }

    for (const exception of exceptions) {
      assertDate("CustomCalendar", exception);
    }

    this.#exceptions = new Set(exceptions);
  }

  /** Whether a holiday falls on `date`, unless it is an exception. */
  has(date: string): boolean {
    if (this.#exceptions.has(date)) {
      return false;
    }

    return (
      this.#dates.has(date) || this.#monthDays.has(date.slice(MONTH_DAY_START)) || this.#ruleDatesOf(date).has(date)
    );
  }

  #index(holiday: Holiday): void {
    if (typeof holiday === "string") {
      this.#dates.add(holiday);
      return;
    }

    if (typeof holiday === "function") {
      this.#rules.push(holiday);
      return;
    }

    this.#monthDays.add(monthDayOf(holiday.month, holiday.day));
  }

  /**
   * A rule of one year may fall in the next or the previous one (e.g. a New
   * Year's holiday observed on December 31), so the years around are run too.
   */
  #ruleDatesAround(year: number): string[] {
    const years = [year - 1, year, year + 1];
    const dates = years.flatMap((ruleYear) => this.#rules.map((rule) => rule(ruleYear)));
    const defined = dates.filter((ruleDate): ruleDate is string => ruleDate !== undefined);
    defined.forEach((ruleDate) => assertDate("CustomCalendar (movable holiday)", ruleDate));
    return defined;
  }

  #ruleDatesOf(date: string): ReadonlySet<string> {
    const year = Number(date.slice(0, YEAR_LENGTH));
    const cached = this.#ruleDatesByYear.get(year);
    if (cached !== undefined) {
      return cached;
    }

    const yearPrefix = `${year}-`;
    const dates = new Set(this.#ruleDatesAround(year).filter((ruleDate) => ruleDate.startsWith(yearPrefix)));

    this.#ruleDatesByYear.set(year, dates);
    return dates;
  }
}
