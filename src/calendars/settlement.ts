import type { BusinessCalendar } from "./business-calendar.js";

/**
 * When transactions are expected on the other side: `days` business days
 * after their date (D+N), counted on `calendar`.
 *
 * @example
 * ```ts
 * const settlement: SettlementOptions = { calendar: calendars.br(), days: 2 };
 * ```
 */
export interface SettlementOptions {
  /** Calendar of whoever settles the money (the bank or the PSP). */
  readonly calendar: BusinessCalendar;

  /** Business days until the money settles, e.g. `2` for D+2 or `30` for D+30. */
  readonly days: number;
}

function isCalendar(calendar: unknown): calendar is BusinessCalendar {
  const candidate = calendar as Partial<BusinessCalendar> | null | undefined;
  return typeof candidate?.isBusinessDay === "function" && typeof candidate.addBusinessDays === "function";
}

/** Whether `value` has a business calendar and a non-negative integer of days. */
export function isSettlement(value: unknown): value is SettlementOptions {
  const { calendar, days } = (value ?? {}) as Partial<SettlementOptions>;
  return isCalendar(calendar) && Number.isSafeInteger(days) && (days as number) >= 0;
}
