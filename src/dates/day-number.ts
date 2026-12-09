const MS_PER_DAY = 86_400_000;
const ISO_DATE_LENGTH = "YYYY-MM-DD".length;
const DAYS_PER_WEEK = 7;
/** 1970-01-01, day number 0, was a Thursday. */
const EPOCH_WEEKDAY = 4;

/** Days since 1970-01-01 for a valid `YYYY-MM-DD` date, so subtracting two gives calendar days. */
export function toDayNumber(date: string): number {
  return Date.parse(date) / MS_PER_DAY;
}

/** Back from a day number to `YYYY-MM-DD`; UTC, so no time zone shifts the day. */
export function fromDayNumber(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, ISO_DATE_LENGTH);
}

/** Calendar days, not business days; negative goes back. */
export function addDays(date: string, days: number): string {
  return fromDayNumber(toDayNumber(date) + days);
}

/** 0 is Sunday and 6 is Saturday, as in `Date.prototype.getDay`. */
export function dayOfWeek(date: string): number {
  return (((toDayNumber(date) + EPOCH_WEEKDAY) % DAYS_PER_WEEK) + DAYS_PER_WEEK) % DAYS_PER_WEEK;
}
