/**
 * Constants of the anonymous Gregorian algorithm (Meeus/Jones/Butcher) for
 * Easter Sunday, named after their role. Source: J. Meeus, "Astronomical
 * Algorithms", 2nd ed., ch. 8.
 */
const MEEUS = {
  metonicCycle: 19,
  century: 100,
  leapCycle: 4,
  lunarCorrectionOffset: 8,
  lunarCorrectionPeriod: 25,
  solarCorrectionOffset: 1,
  solarCorrectionPeriod: 3,
  epactMultiplier: 19,
  epactOffset: 15,
  lunarMonth: 30,
  weekdayOffset: 32,
  weekdayLeapWeight: 2,
  daysPerWeek: 7,
  weekdayCorrectionA: 11,
  weekdayCorrectionB: 22,
  weekdayCorrectionPeriod: 451,
  dateOffset: 114,
  monthLength: 31,
  firstDay: 1,
} as const;

const PAD_LENGTH = 2;
const pad = (value: number) => String(value).padStart(PAD_LENGTH, "0");

/** Easter Sunday of a Gregorian year, as `YYYY-MM-DD`. */
export function easterSunday(year: number): string {
  const golden = year % MEEUS.metonicCycle;
  const century = Math.floor(year / MEEUS.century);
  const yearOfCentury = year % MEEUS.century;
  const skippedLeaps = Math.floor(century / MEEUS.leapCycle);
  const centuryLeapRest = century % MEEUS.leapCycle;
  const lunarCorrection = Math.floor((century + MEEUS.lunarCorrectionOffset) / MEEUS.lunarCorrectionPeriod);
  const solarCorrection = Math.floor((century - lunarCorrection + MEEUS.solarCorrectionOffset) / MEEUS.solarCorrectionPeriod);
  const epact =
    (MEEUS.epactMultiplier * golden + century - skippedLeaps - solarCorrection + MEEUS.epactOffset) % MEEUS.lunarMonth;
  const leapsInCentury = Math.floor(yearOfCentury / MEEUS.leapCycle);
  const yearLeapRest = yearOfCentury % MEEUS.leapCycle;
  const toSunday =
    (MEEUS.weekdayOffset + MEEUS.weekdayLeapWeight * (centuryLeapRest + leapsInCentury) - epact - yearLeapRest) % MEEUS.daysPerWeek;
  const correction = Math.floor(
    (golden + MEEUS.weekdayCorrectionA * epact + MEEUS.weekdayCorrectionB * toSunday) / MEEUS.weekdayCorrectionPeriod,
  );
  const offset = epact + toSunday - MEEUS.daysPerWeek * correction + MEEUS.dateOffset;

  const month = Math.floor(offset / MEEUS.monthLength);
  const day = (offset % MEEUS.monthLength) + MEEUS.firstDay;

  return `${year}-${pad(month)}-${pad(day)}`;
}
