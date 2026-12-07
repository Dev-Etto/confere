/**
 * A holiday that falls on the same day every year, e.g. `{ month: 12, day: 25 }`.
 */
export interface RecurringHoliday {
  /** Month, from `1` (January) to `12` (December). */
  readonly month: number;

  /** Day of the month. */
  readonly day: number;
}

/**
 * A holiday whose date changes every year, e.g. Good Friday. Receives the
 * year and returns that year's date as `YYYY-MM-DD`, or `undefined` when there
 * is no such holiday that year.
 */
export type MovableHoliday = (year: number) => string | undefined;

/**
 * A holiday: one date (`"2026-11-20"`), the same day every year
 * ({@link RecurringHoliday}), or a rule that computes the date per year
 * ({@link MovableHoliday}).
 */
export type Holiday = string | RecurringHoliday | MovableHoliday;
