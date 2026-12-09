import { CustomCalendar, Weekday } from "confere";
import type { Holiday } from "confere";

const christmas = { month: 12, day: 25 };
const thanksgivingLike = (year: number) => `${year}-11-26`;
const base = new CustomCalendar({ holidays: [christmas, "2026-11-20", thanksgivingLike] });

describe("CustomCalendar", () => {
  describe("isBusinessDay", () => {
    it("is false on Saturday and Sunday by default", () => {
      const calendar = new CustomCalendar();

      expect(["2026-12-05", "2026-12-06"].map((date) => calendar.isBusinessDay(date))).toEqual([false, false]);
      expect(calendar.isBusinessDay("2026-12-07")).toBe(true);
      expect(calendar.weekend).toEqual([Weekday.Saturday, Weekday.Sunday]);
    });

    it("supports a Friday and Saturday weekend", () => {
      const calendar = new CustomCalendar({ weekend: [Weekday.Friday, Weekday.Saturday] });

      expect(calendar.isBusinessDay("2026-12-04")).toBe(false);
      expect(calendar.isBusinessDay("2026-12-05")).toBe(false);
      expect(calendar.isBusinessDay("2026-12-06")).toBe(true);
      expect(calendar.addBusinessDays("2026-12-03", 1)).toBe("2026-12-06");
    });

    it("finds the weekday of dates before 1970 too", () => {
      const calendar = new CustomCalendar();

      expect(calendar.isBusinessDay("1969-12-31")).toBe(true);
      expect(calendar.isBusinessDay("1969-12-28")).toBe(false);
    });

    it("supports a calendar with no weekend", () => {
      expect(new CustomCalendar({ weekend: [] }).isBusinessDay("2026-12-06")).toBe(true);
    });

    it("is false on a recurring holiday, every year", () => {
      expect(["2025-12-25", "2026-12-25", "2027-12-25"].map((date) => base.isBusinessDay(date))).toEqual([
        false,
        false,
        false,
      ]);
    });

    it("is false on a single-date holiday only on that date", () => {
      expect(base.isHoliday("2026-11-20")).toBe(true);
      expect(base.isHoliday("2027-11-20")).toBe(false);
    });

    it("is false on a movable holiday, computed for each year", () => {
      expect(base.isHoliday("2026-11-26")).toBe(true);
      expect(base.isHoliday("2030-11-26")).toBe(true);
      expect(base.isHoliday("2030-11-27")).toBe(false);
    });

    it("accepts a movable holiday that skips a year", () => {
      const calendar = new CustomCalendar({ holidays: [(year) => (year === 2026 ? "2026-03-02" : undefined)] });

      expect(calendar.isHoliday("2026-03-02")).toBe(true);
      expect(calendar.isHoliday("2027-03-02")).toBe(false);
    });

    it("accepts February 29 as a recurring holiday, which only falls on leap years", () => {
      const calendar = new CustomCalendar({ holidays: [{ month: 2, day: 29 }] });

      expect(calendar.isHoliday("2028-02-29")).toBe(true);
      expect(calendar.isHoliday("2026-03-01")).toBe(false);
    });
  });

  describe("movable holidays that fall in another year", () => {
    const observedNewYear = (year: number) => (year === 2022 ? "2021-12-31" : undefined);
    const calendar = new CustomCalendar({ holidays: [observedNewYear] });

    it("finds a holiday that a rule of the next year places in this one", () => {
      expect(calendar.isHoliday("2021-12-31")).toBe(true);
      expect(calendar.isBusinessDay("2021-12-31")).toBe(false);
      expect(calendar.isHoliday("2022-12-31")).toBe(false);
    });
  });

  describe("addBusinessDays", () => {
    it("skips the weekend: Friday plus one is Monday", () => {
      expect(base.addBusinessDays("2026-12-04", 1)).toBe("2026-12-07");
    });

    it("skips holidays and weekends together", () => {
      expect(base.addBusinessDays("2026-12-24", 1)).toBe("2026-12-28");
      expect(base.addBusinessDays("2026-11-19", 2)).toBe("2026-11-24");
    });

    it("counts D+30 in business days", () => {
      expect(new CustomCalendar().addBusinessDays("2026-12-01", 30)).toBe("2027-01-12");
    });

    it("keeps a business day for D+0 and rolls a non-business day forward", () => {
      expect(base.addBusinessDays("2026-12-07", 0)).toBe("2026-12-07");
      expect(base.addBusinessDays("2026-12-05", 0)).toBe("2026-12-07");
      expect(base.addBusinessDays("2026-12-25", 0)).toBe("2026-12-28");
    });

    it.each([-1, 1.5, Number.NaN, "2"])("throws a TypeError for days %p", (days) => {
      expect(() => base.addBusinessDays("2026-12-01", days as number)).toThrow(TypeError);
    });
  });

  describe("immutability", () => {
    it("add returns a new calendar and leaves the original untouched", () => {
      const extended = base.add({ month: 1, day: 25 });

      expect(extended).not.toBe(base);
      expect(extended.isHoliday("2027-01-25")).toBe(true);
      expect(base.isHoliday("2027-01-25")).toBe(false);
      expect(base.holidays).toHaveLength(3);
    });

    it("remove returns a new calendar without the holiday, for every kind", () => {
      const removed = base.remove({ month: 12, day: 25 }, "2026-11-20", thanksgivingLike);

      expect(removed.holidays).toEqual([]);
      expect(removed.exceptions).toEqual([]);
      expect(base.isHoliday("2026-12-25")).toBe(true);
    });

    it("remove of one date that a rule falls on makes only that date an exception", () => {
      const calendar = base.remove("2026-12-25");

      expect(calendar.isHoliday("2026-12-25")).toBe(false);
      expect(calendar.isHoliday("2027-12-25")).toBe(true);
      expect(calendar.exceptions).toEqual(["2026-12-25"]);
    });

    it("an exception never makes a weekend day a business day", () => {
      expect(base.remove("2027-12-25").isBusinessDay("2027-12-25")).toBe(false);
    });

    it("add of an exception's date makes it a holiday again", () => {
      const calendar = base.remove("2026-12-25").add("2026-12-25");

      expect(calendar.exceptions).toEqual([]);
      expect(calendar.isHoliday("2026-12-25")).toBe(true);
    });

    it("keeps the weekend when adding and removing", () => {
      const gulf = new CustomCalendar({ weekend: [Weekday.Friday, Weekday.Saturday] });

      expect(gulf.add(christmas).remove(christmas).weekend).toEqual([Weekday.Friday, Weekday.Saturday]);
    });

    it("freezes what it exposes and copies what it receives", () => {
      const holidays: Holiday[] = [christmas];
      const calendar = new CustomCalendar({ holidays });
      holidays.push("2026-01-01");

      expect(calendar.holidays).toEqual([christmas]);
      expect(Object.isFrozen(calendar.holidays)).toBe(true);
      expect(Object.isFrozen(calendar.weekend)).toBe(true);
      expect(Object.isFrozen(calendar.exceptions)).toBe(true);
    });
  });

  describe("validation", () => {
    it.each([
      [{ weekend: [0, 1, 2, 3, 4, 5, 6] }],
      [{ weekend: [7] }],
      [{ weekend: "sat" }],
      [{ holidays: ["2026-02-30"] }],
      [{ holidays: [{ month: 13, day: 1 }] }],
      [{ holidays: [{ month: 4, day: 31 }] }],
      [{ holidays: [{ month: 1.5, day: 1 }] }],
      [{ holidays: [42] }],
      [{ holidays: [null] }],
      [{ exceptions: ["25/12/2026"] }],
    ])("throws a TypeError for %p", (options) => {
      expect(() => new CustomCalendar(options as never)).toThrow(TypeError);
    });

    it("throws a TypeError for an invalid date", () => {
      expect(() => base.isBusinessDay("2026-13-01")).toThrow(
        'isBusinessDay: "2026-13-01" is not a valid date in YYYY-MM-DD format.',
      );
      expect(() => base.isHoliday("x")).toThrow(TypeError);
      expect(() => base.addBusinessDays("x", 1)).toThrow(TypeError);
    });

    it("throws a TypeError when a movable rule returns an invalid date", () => {
      const calendar = new CustomCalendar({ holidays: [() => "not a date"] });

      expect(() => calendar.isHoliday("2026-12-01")).toThrow("CustomCalendar (movable holiday)");
    });
  });
});

describe("the last date", () => {
  it("throws instead of looking for a business day after 9999-12-31", () => {
    const calendar = new CustomCalendar();

    expect(calendar.addBusinessDays("9999-12-30", 0)).toBe("9999-12-30");
    expect(() => calendar.addBusinessDays("9999-12-31", 1)).toThrow("dates end at 9999-12-31");
    expect(() => calendar.addBusinessDays("9999-12-30", 2)).toThrow(TypeError);
  });
});
