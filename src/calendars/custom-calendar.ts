import { addDays, dayOfWeek } from "#dates";
import type { BusinessCalendar } from "./business-calendar.js";
import { HINTS } from "./hints.js";
import type { Holiday } from "./holiday.js";
import { assertDate, HolidaySet, isSameHoliday } from "./holiday-set.js";
import { ALL_WEEKDAYS, DEFAULT_WEEKEND } from "./weekday.js";
import type { Weekday } from "./weekday.js";

/**
 * Options of {@link CustomCalendar}.
 */
export interface CustomCalendarOptions {
  /** Days of the week with no business. Default: Saturday and Sunday. */
  readonly weekend?: readonly Weekday[];

  /** Holidays: dates, recurring `{ month, day }` or movable rules. See {@link Holiday}. */
  readonly holidays?: readonly Holiday[];

  /**
   * Dates on which no holiday applies, e.g. a recurring holiday that was
   * cancelled one year. A weekend day is still not a business day.
   */
  readonly exceptions?: readonly string[];
}

/** D+0 on a day with no business settles on the next business day, the same as D+1 from it. */
const NEXT_BUSINESS_DAY = 1;
/** The last date `YYYY-MM-DD` can write: a business day after it does not exist. */
const LAST_DATE = "9999-12-31";

function assertWeekend(weekend: unknown): asserts weekend is readonly Weekday[] {
  const isValid =
    Array.isArray(weekend) &&
    weekend.every((day) => ALL_WEEKDAYS.has(day)) &&
    new Set(weekend).size < ALL_WEEKDAYS.size;

  if (!isValid) {
    throw new TypeError(HINTS.invalidWeekend);
  }
}

function assertDays(days: unknown): asserts days is number {
  if (!Number.isSafeInteger(days) || (days as number) < 0) {
    throw new TypeError(HINTS.invalidDays(days));
  }
}

/**
 * A {@link BusinessCalendar} built from your own weekend and holidays.
 *
 * Immutable: {@link CustomCalendar.add} and {@link CustomCalendar.remove}
 * return a new calendar and leave the original untouched, so a shared
 * calendar (e.g. a national one) can be extended per city or institution.
 *
 * Use the calendar of whoever settles the money (the bank or the PSP), not
 * the one of your company.
 *
 * @example
 * ```ts
 * const calendar = new CustomCalendar({
 *   holidays: [
 *     { month: 12, day: 25 },
 *     "2026-11-20",
 *     (year) => (year >= 2024 ? `${year}-11-20` : undefined),
 *   ],
 * });
 *
 * calendar.addBusinessDays("2026-12-24", 1); // "2026-12-28" (25th is a holiday, then the weekend)
 *
 * const gulf = new CustomCalendar({ weekend: [Weekday.Friday, Weekday.Saturday] });
 * ```
 */
export class CustomCalendar implements BusinessCalendar {
  readonly #weekend: readonly Weekday[];
  readonly #weekendSet: ReadonlySet<number>;
  readonly #holidays: readonly Holiday[];
  readonly #exceptions: readonly string[];
  readonly #holidaySet: HolidaySet;

  /** Throws a `TypeError` if the weekend has all seven days, or a holiday or exception is invalid. */
  constructor(options: CustomCalendarOptions = {}) {
    const { weekend = DEFAULT_WEEKEND, holidays = [], exceptions = [] } = options;
    assertWeekend(weekend);

    this.#weekend = Object.freeze([...weekend]);
    this.#weekendSet = new Set(weekend);
    this.#holidays = Object.freeze([...holidays]);
    this.#exceptions = Object.freeze([...exceptions]);
    this.#holidaySet = new HolidaySet(this.#holidays, this.#exceptions);
  }

  /** Days of the week with no business. */
  get weekend(): readonly Weekday[] {
    return this.#weekend;
  }

  /** The holidays, in the order they were added. */
  get holidays(): readonly Holiday[] {
    return this.#holidays;
  }

  /** Dates on which no holiday applies. */
  get exceptions(): readonly string[] {
    return this.#exceptions;
  }

  /**
   * Whether `date` is a holiday (weekends aside).
   *
   * @param date - A date as `YYYY-MM-DD`.
   * @returns `true` on a holiday that no exception removes.
   * @throws TypeError for an invalid date.
   */
  isHoliday(date: string): boolean {
    assertDate("isHoliday", date);
    return this.#holidaySet.has(date);
  }

  /**
   * Whether money moves on `date`.
   *
   * @param date - A date as `YYYY-MM-DD`.
   * @returns `false` on the weekend and on holidays.
   * @throws TypeError for an invalid date.
   */
  isBusinessDay(date: string): boolean {
    assertDate("isBusinessDay", date);
    return this.#isBusinessDay(date);
  }

  /**
   * The date `days` business days after `date` (D+N): Friday plus one is
   * Monday. With `0`, `date` itself if it is a business day, otherwise the
   * next one.
   *
   * @param date - The start date, as `YYYY-MM-DD`.
   * @param days - How many business days to add, a non-negative integer.
   * @returns The resulting date, as `YYYY-MM-DD`.
   * @throws TypeError for an invalid date, a negative or fractional `days`, or a result after 9999-12-31.
   *
   * @example
   * ```ts
   * calendars.br().addBusinessDays("2026-12-24", 1); // "2026-12-28"
   * ```
   */
  addBusinessDays(date: string, days: number): string {
    assertDate("addBusinessDays", date);
    assertDays(days);

    if (days === 0 && this.#isBusinessDay(date)) {
      return date;
    }

    let current = date;
    let remaining = days === 0 ? NEXT_BUSINESS_DAY : days;

    while (remaining > 0) {
      if (current === LAST_DATE) {
        throw new TypeError(HINTS.pastLastDate(date, days));
      }

      current = addDays(current, 1);
      remaining -= this.#isBusinessDay(current) ? 1 : 0;
    }

    return current;
  }

  /**
   * A new calendar with more holidays. A date that was an exception becomes
   * a holiday again.
   *
   * @param holidays - Dates, recurring `{ month, day }` or movable rules.
   * @returns A new calendar; this one does not change.
   *
   * @example
   * ```ts
   * const saoPaulo = national.add({ month: 1, day: 25 }, { month: 7, day: 9 });
   * ```
   */
  add(...holidays: Holiday[]): CustomCalendar {
    return new CustomCalendar({
      weekend: this.#weekend,
      holidays: [...this.#holidays, ...holidays],
      exceptions: this.#exceptions.filter((date) => !holidays.includes(date)),
    });
  }

  /**
   * A new calendar without the given holidays. A date that is not one of the
   * holidays (e.g. a day a recurring holiday falls on) becomes an exception:
   * no holiday applies on it.
   *
   * @param holidays - The holidays to remove, or dates on which no holiday applies.
   * @returns A new calendar; this one does not change.
   *
   * @example
   * ```ts
   * const withoutChristmas = calendar.remove({ month: 12, day: 25 });
   * const onlyThisYear = calendar.remove("2026-12-25");
   * ```
   */
  remove(...holidays: Holiday[]): CustomCalendar {
    const kept = this.#holidays.filter((holiday) => !holidays.some((removed) => isSameHoliday(holiday, removed)));
    const unmatched = holidays.filter(
      (removed): removed is string =>
        typeof removed === "string" && !this.#holidays.some((holiday) => isSameHoliday(holiday, removed)),
    );

    return new CustomCalendar({
      weekend: this.#weekend,
      holidays: kept,
      exceptions: [...this.#exceptions, ...unmatched],
    });
  }

  #isBusinessDay(date: string): boolean {
    return !this.#weekendSet.has(dayOfWeek(date)) && !this.#holidaySet.has(date);
  }
}
