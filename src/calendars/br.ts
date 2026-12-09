import { addDays } from "#dates";
import { CustomCalendar } from "./custom-calendar.js";
import { easterSunday } from "./easter.js";
import { HINTS } from "./hints.js";
import type { Holiday, MovableHoliday } from "./holiday.js";

/**
 * Options of `calendars.br()`.
 */
export interface BrazilCalendarOptions {
  /**
   * Treat Carnival Monday and Tuesday as holidays. They are not national
   * holidays by law, but banks do not settle on them, so they are in the
   * financial market's calendar. Default: `true`.
   */
  readonly carnival?: boolean;
}

/**
 * National holidays on a fixed day. Sources: Lei nº 662/1949 as amended by
 * Lei nº 10.607/2002 (https://www.planalto.gov.br/ccivil_03/leis/2002/l10607.htm)
 * and Lei nº 6.802/1980 (https://www.planalto.gov.br/ccivil_03/leis/l6802.htm).
 */
const FIXED_HOLIDAYS: readonly Holiday[] = [
  { month: 1, day: 1 },
  { month: 4, day: 21 },
  { month: 5, day: 1 },
  { month: 9, day: 7 },
  { month: 10, day: 12 },
  { month: 11, day: 2 },
  { month: 11, day: 15 },
  { month: 12, day: 25 },
];

/**
 * Dia Nacional de Zumbi e da Consciência Negra, a national holiday since
 * Lei nº 14.759/2023 (https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/l14759.htm).
 */
const BLACK_CONSCIOUSNESS_SINCE = 2024;
const blackConsciousnessDay: MovableHoliday = (year) =>
  year >= BLACK_CONSCIOUSNESS_SINCE ? `${year}-11-20` : undefined;

/**
 * Days from Easter Sunday of the holidays that move with it, as in the
 * ANBIMA national holiday calendar used for financial settlement
 * (https://www.anbima.com.br/feriados/feriados.asp).
 */
const FROM_EASTER = {
  carnivalMonday: -48,
  carnivalTuesday: -47,
  goodFriday: -2,
  corpusChristi: 60,
} as const;

const fromEaster =
  (days: number): MovableHoliday =>
  (year) =>
    addDays(easterSunday(year), days);

const goodFriday = fromEaster(FROM_EASTER.goodFriday);
const corpusChristi = fromEaster(FROM_EASTER.corpusChristi);
const carnivalMonday = fromEaster(FROM_EASTER.carnivalMonday);
const carnivalTuesday = fromEaster(FROM_EASTER.carnivalTuesday);

/**
 * The national business calendar of Brazil, as banks settle: Saturday and
 * Sunday off, the national holidays, Good Friday, Corpus Christi and, by
 * default, Carnival Monday and Tuesday. Ash Wednesday is a business day
 * (banks open at noon).
 *
 * State and city holidays depend on where the money is settled. Add them
 * with `.add()`, which returns a new calendar:
 *
 * @example
 * ```ts
 * const national = calendars.br();
 *
 * const saoPaulo = national.add(
 *   { month: 1, day: 25 },
 *   { month: 7, day: 9 },
 * );
 *
 * saoPaulo.addBusinessDays("2026-12-24", 1); // "2026-12-28"
 *
 * const withoutCarnival = calendars.br({ carnival: false });
 * ```
 */
export function br(options: BrazilCalendarOptions = {}): CustomCalendar {
  const { carnival = true } = options;
  if (typeof carnival !== "boolean") {
    throw new TypeError(HINTS.invalidCarnival(carnival));
  }

  const carnivalDays = carnival ? [carnivalMonday, carnivalTuesday] : [];

  return new CustomCalendar({
    holidays: [...FIXED_HOLIDAYS, blackConsciousnessDay, goodFriday, corpusChristi, ...carnivalDays],
  });
}

/**
 * Ready-made business calendars, one per country.
 *
 * @example
 * ```ts
 * const calendar = calendars.br();
 * calendar.isBusinessDay("2026-11-20"); // false
 * ```
 */
export const calendars = Object.freeze({
  /** The Brazilian national banking calendar, with Carnival as a holiday by default. */
  br,
});
