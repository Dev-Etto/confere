/**
 * Days of the week, numbered as in `Date.prototype.getDay` (Sunday is `0`).
 *
 * Use the object for values (`Weekday.Saturday`) and the type of the same
 * name for annotations.
 */
export const Weekday = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
} as const;

/** One of the values of {@link Weekday}, from `0` (Sunday) to `6` (Saturday). */
export type Weekday = (typeof Weekday)[keyof typeof Weekday];

/** Saturday and Sunday, the default weekend. */
export const DEFAULT_WEEKEND: readonly Weekday[] = Object.freeze([Weekday.Saturday, Weekday.Sunday]);

export const ALL_WEEKDAYS: ReadonlySet<number> = new Set(Object.values(Weekday));
