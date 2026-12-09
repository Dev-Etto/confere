import { addDays } from "#dates";
import { calendars } from "confere";
import { easterSunday } from "./easter.js";

const DAYS_IN_YEAR = 365;

const datesOf = (year: number) =>
  Array.from({ length: DAYS_IN_YEAR + 1 }, (_, index) => addDays(`${year}-01-01`, index)).filter((date) =>
    date.startsWith(String(year)),
  );

const holidaysOf = (year: number, calendar = calendars.br()) => datesOf(year).filter((date) => calendar.isHoliday(date));

const withYear = (year: number, monthDays: readonly string[]) => monthDays.map((monthDay) => `${year}-${monthDay}`);

describe("easterSunday", () => {
  it.each([
    [1818, "1818-03-22"],
    [2000, "2000-04-23"],
    [2019, "2019-04-21"],
    [2024, "2024-03-31"],
    [2025, "2025-04-20"],
    [2026, "2026-04-05"],
    [2027, "2027-03-28"],
    [2038, "2038-04-25"],
    [2285, "2285-03-22"],
  ])("%i is %s", (year, date) => {
    expect(easterSunday(year)).toBe(date);
  });
});

describe("calendars.br", () => {
  it.each([
    [
      2025,
      ["01-01", "03-03", "03-04", "04-18", "04-21", "05-01", "06-19", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"],
    ],
    [
      2026,
      ["01-01", "02-16", "02-17", "04-03", "04-21", "05-01", "06-04", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"],
    ],
    [
      2027,
      ["01-01", "02-08", "02-09", "03-26", "04-21", "05-01", "05-27", "09-07", "10-12", "11-02", "11-15", "11-20", "12-25"],
    ],
  ])("has the national holidays of %i", (year, monthDays) => {
    expect(holidaysOf(year)).toEqual(withYear(year, monthDays));
  });

  it("has no Consciência Negra holiday before 2024", () => {
    expect(holidaysOf(2023)).toEqual(
      withYear(2023, ["01-01", "02-20", "02-21", "04-07", "04-21", "05-01", "06-08", "09-07", "10-12", "11-02", "11-15", "12-25"]),
    );
  });

  it("treats Ash Wednesday as a business day", () => {
    expect(calendars.br().isBusinessDay("2026-02-18")).toBe(true);
  });

  it("leaves Carnival out with { carnival: false }", () => {
    const calendar = calendars.br({ carnival: false });

    expect(calendar.isBusinessDay("2026-02-16")).toBe(true);
    expect(calendar.isBusinessDay("2026-02-17")).toBe(true);
    expect(calendar.isBusinessDay("2026-04-03")).toBe(false);
  });

  it("settles D+1 across Carnival and the weekend", () => {
    expect(calendars.br().addBusinessDays("2026-02-13", 1)).toBe("2026-02-18");
  });

  it("adds state and city holidays without changing the national calendar", () => {
    const national = calendars.br();
    const saoPaulo = national.add({ month: 1, day: 25 }, { month: 7, day: 9 });

    expect(saoPaulo.isHoliday("2027-01-25")).toBe(true);
    expect(saoPaulo.isHoliday("2027-07-09")).toBe(true);
    expect(national.isHoliday("2027-01-25")).toBe(false);
  });

  it("returns a new calendar on every call", () => {
    expect(calendars.br()).not.toBe(calendars.br());
    expect(Object.isFrozen(calendars)).toBe(true);
  });

  it("throws a TypeError for a carnival option that is not a boolean", () => {
    expect(() => calendars.br({ carnival: "yes" } as never)).toThrow(
      'calendars.br: "carnival" must be a boolean, got string.',
    );
  });
});
