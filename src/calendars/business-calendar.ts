/**
 * Tells which days money moves: business days, as opposed to weekends and
 * holidays.
 *
 * Use the calendar of **whoever settles the money** (the bank or the PSP),
 * not the calendar of your company: a payment due on a bank holiday settles
 * on the bank's next business day, even if your office was open.
 *
 * Dates are `YYYY-MM-DD` strings, with no time or time zone.
 */
export interface BusinessCalendar {
  /** Whether money moves on `date`: not a weekend day and not a holiday. */
  isBusinessDay(date: string): boolean;

  /**
   * The date `days` business days after `date` (D+N). With `0`, `date`
   * itself if it is a business day, otherwise the next business day.
   */
  addBusinessDays(date: string, days: number): string;
}
