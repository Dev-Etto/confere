const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01 for a valid `YYYY-MM-DD` date, so subtracting two gives calendar days. */
export function toDayNumber(date: string): number {
  return Date.parse(date) / MS_PER_DAY;
}
