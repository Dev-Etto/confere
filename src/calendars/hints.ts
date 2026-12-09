import { quote } from "#validation";
import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const EN = {
  invalidDate: (where: string, value: unknown) =>
    `${where}: ${quote(value)} is not a valid date in YYYY-MM-DD format.`,
  invalidRecurring: (value: unknown) =>
    `CustomCalendar: ${JSON.stringify(value)} is not a valid recurring holiday; use { month: 1-12, day: 1-31 } for a day that exists.`,
  invalidHoliday: (value: unknown) =>
    `CustomCalendar: ${quote(value)} is not a holiday; use "YYYY-MM-DD", { month, day } or a function of the year.`,
  invalidWeekend: "CustomCalendar: \"weekend\" must list weekdays from 0 (Sunday) to 6 (Saturday), and not all seven.",
  invalidCarnival: (value: unknown) => `calendars.br: "carnival" must be a boolean, got ${typeof value}.`,
  pastLastDate: (date: string, days: number) =>
    `addBusinessDays: there is no business day ${days} after ${date}; dates end at 9999-12-31.`,
  invalidDays: (days: unknown) =>
    `addBusinessDays: "days" must be a non-negative integer, got ${quote(days)}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("calendars.hints", { en: EN, "pt-BR": PT_BR, es: ES });
