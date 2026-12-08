import { BreakType, calendars, confere, CustomCalendar, defaultRules, explain, Reconciler } from "confere";
import type { BusinessCalendar } from "confere";
import { createBuilders } from "confere/testing";

const { txn } = createBuilders({ amount: 10_000 });

const reconcilerWith = (days: number, calendar: BusinessCalendar = calendars.br()) =>
  new Reconciler({ rules: defaultRules(), settlement: { calendar, days } });

const breakOf = (report: ReturnType<Reconciler["run"]>, id: string) =>
  report.breaks.find((brk) => [...brk.left, ...brk.right].some((t) => t.id === id));

describe("settlement", () => {
  it("is pending while the expected date is after asOf, across the weekend", () => {
    const report = reconcilerWith(2).run([txn({ id: "pay_1", date: "2026-12-03" })], [], { asOf: "2026-12-04" });

    expect(report.breaks).toEqual([
      {
        type: BreakType.PendingSettlement,
        left: [txn({ id: "pay_1", date: "2026-12-03" })],
        right: [],
        reason:
          "not on the external (right) side yet, but still within the settlement term: " +
          "expected by 2026-12-07 (D+2), after the reference date 2026-12-04",
        expectedSettlement: "2026-12-07",
      },
    ]);
    expect(report.summary.breaksByType[BreakType.PendingSettlement]).toBe(1);
  });

  it("is missing_external once the expected date is on or before asOf", () => {
    const report = reconcilerWith(2).run(
      [txn({ id: "pay_1", date: "2026-12-01" }), txn({ id: "pay_2", date: "2026-12-02", amount: 20_000 })],
      [],
      { asOf: "2026-12-04" },
    );

    expect(report.breaks.map((brk) => [brk.type, brk.expectedSettlement])).toEqual([
      [BreakType.MissingExternal, "2026-12-03"],
      [BreakType.MissingExternal, "2026-12-04"],
    ]);
    expect(report.breaks[0]?.reason).toBe(
      "no rule found this transaction on the external (right) side; it should have settled by 2026-12-03 " +
        "(D+2), on or before the reference date 2026-12-04",
    );
  });

  it("skips a holiday and the weekend: D+2 from the day before Consciência Negra", () => {
    const left = [txn({ id: "pay_1", date: "2026-11-19" })];

    expect(breakOf(reconcilerWith(2).run(left, [], { asOf: "2026-11-23" }), "pay_1")).toMatchObject({
      type: BreakType.PendingSettlement,
      expectedSettlement: "2026-11-24",
    });
    expect(reconcilerWith(2).run(left, [], { asOf: "2026-11-24" })).toHaveBreak(BreakType.MissingExternal, "pay_1");
  });

  it("skips Carnival", () => {
    const report = reconcilerWith(1).run([txn({ id: "pay_1", date: "2026-02-13" })], [], { asOf: "2026-02-17" });

    expect(report.breaks[0]).toMatchObject({ type: BreakType.PendingSettlement, expectedSettlement: "2026-02-18" });
  });

  it("only applies to the left side: the right side stays missing_internal", () => {
    const report = reconcilerWith(30).run([], [txn({ source: "bank", id: "stmt_1", date: "2026-12-03" })], {
      asOf: "2026-12-03",
    });

    expect(report.breaks.map((brk) => brk.type)).toEqual([BreakType.MissingInternal]);
    expect(report.breaks[0]).not.toHaveProperty("expectedSettlement");
  });

  it("does not change matches or other breaks", () => {
    const left = [txn({ id: "pay_1", date: "2026-12-01" })];
    const right = [txn({ source: "bank", id: "stmt_1", date: "2026-12-01" })];

    expect(reconcilerWith(2).run(left, right, { asOf: "2026-12-01" })).toEqual(
      new Reconciler({ rules: defaultRules() }).run(left, right),
    );
  });

  it("computes the expected date once per transaction date", () => {
    const base = new CustomCalendar();
    let calls = 0;
    const calendar: BusinessCalendar = {
      isBusinessDay: (date) => base.isBusinessDay(date),
      addBusinessDays: (date, days) => {
        calls += 1;
        return base.addBusinessDays(date, days);
      },
    };
    const left = ["pay_1", "pay_2", "pay_3"].map((id, index) =>
      txn({ id, date: "2026-12-01", amount: 1_000 * (index + 1) }),
    );

    reconcilerWith(2, calendar).run(left, [], { asOf: "2026-12-01" });

    expect(calls).toBe(1);
  });

  it("works with any object that implements BusinessCalendar", () => {
    const everyDay: BusinessCalendar = {
      isBusinessDay: () => true,
      addBusinessDays: (date) => date,
    };
    const report = reconcilerWith(0, everyDay).run([txn({ id: "pay_1", date: "2026-12-05" })], [], {
      asOf: "2026-12-04",
    });

    expect(report).toHaveBreak(BreakType.PendingSettlement, "pay_1");
  });

  it("shows the expected date in explain()", () => {
    const report = reconcilerWith(2).run([txn({ id: "pay_1", date: "2026-12-03" })], [], { asOf: "2026-12-04" });
    const why = explain(report, "pay_1");

    expect(why).toMatchObject({ breakType: BreakType.PendingSettlement, expectedSettlement: "2026-12-07" });
    expect(why?.text.split("\n").at(-1)).toBe(
      "  → pending_settlement: not on the external (right) side yet, but still within the settlement term: " +
        "expected by 2026-12-07 (D+2), after the reference date 2026-12-04",
    );
  });

  it("is available in the confere() shortcut", () => {
    const report = confere([txn({ id: "pay_1", date: "2026-12-03" })], [], {
      settlement: { calendar: calendars.br(), days: 2 },
      asOf: "2026-12-04",
    });

    expect(report).toHaveBreak(BreakType.PendingSettlement, "pay_1");
  });

  it("exposes the settlement term, frozen", () => {
    const calendar = calendars.br();
    const reconciler = reconcilerWith(2, calendar);

    expect(reconciler.settlement).toEqual({ calendar, days: 2 });
    expect(Object.isFrozen(reconciler.settlement)).toBe(true);
    expect(new Reconciler({ rules: defaultRules() }).settlement).toBeUndefined();
  });

  describe("asOf", () => {
    it("is required with a settlement term", () => {
      expect(() => reconcilerWith(2).run([], [])).toThrow(
        'Reconciler.run: "asOf" must be a date in YYYY-MM-DD format, got undefined.',
      );
    });

    it.each(["07/12/2026", "2026-12-32", 20261207])("throws a TypeError for %p", (asOf) => {
      expect(() => reconcilerWith(2).run([], [], { asOf: asOf as string })).toThrow(TypeError);
    });

    it("is checked even without a settlement term, and otherwise ignored", () => {
      const reconciler = new Reconciler({ rules: defaultRules() });

      expect(() => reconciler.run([], [], { asOf: "tomorrow" })).toThrow(TypeError);
      expect(reconciler.run([txn({ id: "pay_1", date: "2026-12-03" })], [], { asOf: "2026-12-01" })).toHaveBreak(
        BreakType.MissingExternal,
        "pay_1",
      );
    });
  });

  it.each([
    [{ calendar: calendars.br(), days: -1 }],
    [{ calendar: calendars.br(), days: 1.5 }],
    [{ calendar: {}, days: 2 }],
    [{ calendar: null, days: 2 }],
    [{ days: 2 }],
    [null],
  ])("throws a TypeError for settlement %p", (settlement) => {
    expect(() => new Reconciler({ rules: defaultRules(), settlement: settlement as never })).toThrow(
      'Reconciler: "settlement" must be { calendar, days }',
    );
  });
});
