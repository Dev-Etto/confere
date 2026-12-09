import { BreakType, calendars, explain, FeeRule, PayoutRule, Reconciler, ReferenceRule, Rounding, Rule } from "confere";
import type { PayoutRuleOptions, Txn } from "confere";

const txn = (source: string, id: string, amount: number, date: string, reference?: string, currency = "BRL"): Txn => ({
  id,
  source,
  amount,
  currency,
  date,
  ...(reference === undefined ? {} : { reference }),
});

const sale = (id: string, amount: number, date: string, payout?: string, currency?: string) =>
  txn("psp", id, amount, date, payout, currency);
const credit = (id: string, amount: number, date: string, payout?: string, currency?: string) =>
  txn("bank", id, amount, date, payout, currency);

const ids = (list: readonly Txn[]) => list.map((item) => item.id);
const byReference = (item: Txn) => item.reference;
const d1 = { calendar: calendars.br(), days: 1 };

describe("PayoutRule", () => {
  it("is a Rule named payout, with no fee, no tolerance and no group limit by default", () => {
    const rule = new PayoutRule({ payoutId: byReference });

    expect(rule).toBeInstanceOf(Rule);
    expect([rule.name, rule.payoutId, rule.settlement, rule.fee, rule.toleranceDays, rule.maxGroupSize]).toEqual([
      "payout",
      { left: byReference, right: byReference },
      undefined,
      undefined,
      0,
      Number.POSITIVE_INFINITY,
    ]);
  });

  describe("by payout id", () => {
    const rule = new PayoutRule({ payoutId: byReference, fee: { percent: 2 } });

    it("matches the transactions of a payout with its credit and records the fees", () => {
      const left = [sale("s1", 10_000, "2026-12-01", "PO1"), sale("s2", 5_000, "2026-12-02", "PO1")];
      const right = [credit("c1", 14_700, "2026-12-03", "PO1")];

      expect(rule.match(left, right)).toEqual({
        matches: [
          {
            left,
            right,
            rule: "payout",
            reason: 'payout "PO1": 2 transaction(s) add up to 15000 minus fees of 300 = 14700 (minor units), the amount of the credit',
            explainedDifference: { amount: 300, reason: "fees" },
          },
        ],
        breaks: [],
        rejections: [],
        left: [],
        right: [],
      });
    });

    it("records no explained difference without fees", () => {
      const noFee = new PayoutRule({ payoutId: byReference });
      const result = noFee.match([sale("s1", 10_000, "2026-12-01", "PO1")], [credit("c1", 10_000, "2026-12-01", "PO1")]);

      expect(result.matches[0]).not.toHaveProperty("explainedDifference");
      expect(result.matches[0]?.reason).toBe(
        'payout "PO1": 1 transaction(s) add up to 10000 (minor units), the amount of the credit',
      );
    });

    it("nets refunds without a fee", () => {
      const result = rule.match(
        [sale("s1", 10_000, "2026-12-01", "PO1"), sale("r1", -3_000, "2026-12-01", "PO1"), sale("z1", 0, "2026-12-01", "PO1")],
        [credit("c1", 6_800, "2026-12-02", "PO1")],
      );

      expect(result.matches[0]?.explainedDifference).toEqual({ amount: 200, reason: "fees" });
    });

    it("reports amount_mismatch when the credit is not the net total", () => {
      const result = rule.match(
        [sale("s1", 10_000, "2026-12-01", "PO1"), sale("s2", 5_000, "2026-12-01", "PO1")],
        [credit("c1", 14_600, "2026-12-02", "PO1")],
      );

      expect(result.breaks).toEqual([
        expect.objectContaining({
          type: BreakType.AmountMismatch,
          reason:
            'payout "PO1": 2 transaction(s) add up to 15000 minus fees of 300 = 14700, but the credit is ' +
            "14600 BRL (minor units), a difference of 100",
        }),
      ]);
      expect([result.left, result.right]).toEqual([[], []]);
    });

    it("never guesses between two credits with the same payout id", () => {
      const result = rule.match(
        [sale("s1", 10_000, "2026-12-01", "PO1")],
        [credit("c1", 9_800, "2026-12-02", "PO1"), credit("c2", 9_800, "2026-12-02", "PO1")],
      );

      expect(result.breaks).toEqual([
        {
          type: BreakType.Ambiguous,
          left: [sale("s1", 10_000, "2026-12-01", "PO1")],
          right: [credit("c1", 9_800, "2026-12-02", "PO1"), credit("c2", 9_800, "2026-12-02", "PO1")],
          reason:
            'payout "PO1" has 1 transaction(s) on the left and 2 credits on the right; ' +
            "the rule never guesses which credit pays which transactions",
        },
      ]);
    });

    it("passes on a payout id found on one side only, with a rejection", () => {
      const result = rule.match([sale("s1", 10_000, "2026-12-01", "PO1")], [credit("c1", 9_800, "2026-12-02", "PO2")]);

      expect(result.rejections).toEqual([
        { rule: "payout", txn: { source: "psp", id: "s1" }, reason: 'payout "PO1" not found on the other side' },
        { rule: "payout", txn: { source: "bank", id: "c1" }, reason: 'payout "PO2" not found on the other side' },
      ]);
      expect([ids(result.left), ids(result.right)]).toEqual([["s1"], ["c1"]]);
    });

    it("keeps currencies apart", () => {
      const result = rule.match(
        [sale("s1", 10_000, "2026-12-01", "PO1"), sale("s2", 10_000, "2026-12-01", "PO1", "USD")],
        [credit("c1", 9_800, "2026-12-02", "PO1")],
      );

      expect(result.matches.map((match) => ids(match.left))).toEqual([["s1"]]);
      expect(ids(result.left)).toEqual(["s2"]);
    });

    it("passes transactions without a payout id on untouched", () => {
      const left = [sale("s1", 10_000, "2026-12-01"), sale("s2", 10_000, "2026-12-01", "")];
      const right = [credit("c1", 9_800, "2026-12-02")];
      const result = rule.match(left, right);

      expect(result).toEqual({ matches: [], breaks: [], rejections: [], left, right });
    });

    it("reads the id of each side with its own function", () => {
      const payoutOf = (item: Txn) => (item.original as { payoutId?: string } | undefined)?.payoutId;
      const split = new PayoutRule({ payoutId: { left: payoutOf, right: byReference } });
      const left = [{ ...sale("s1", 1_000, "2026-12-01"), original: { payoutId: "PO1" } }];
      const result = split.match(left, [credit("c1", 1_000, "2026-12-02", "PO1")]);

      expect(split.payoutId).toEqual({ left: payoutOf, right: byReference });
      expect(result.matches).toHaveLength(1);
    });

    it("accepts a FeeRule for the fee", () => {
      const fee = new FeeRule({ percent: 2.5, fixed: 10, rounding: Rounding.Down });
      const withRule = new PayoutRule({ payoutId: byReference, fee });
      const result = withRule.match([sale("s1", 999, "2026-12-01", "PO1")], [credit("c1", 965, "2026-12-01", "PO1")]);

      expect(withRule.fee).toBe(fee);
      expect(result.matches[0]?.explainedDifference).toEqual({ amount: 34, reason: "fees" });
    });
  });

  describe("by settlement window", () => {
    const rule = new PayoutRule({ settlement: d1, fee: { percent: 2 } });
    const weekend = [
      sale("fri", 10_000, "2026-12-04"),
      sale("sat", 5_000, "2026-12-05"),
      sale("sun", 2_500, "2026-12-06"),
    ];

    it("groups the sales paid out on the same business day and matches their net total", () => {
      const right = [credit("mon", 17_150, "2026-12-07")];
      const result = rule.match(weekend, right);

      expect(result.matches).toEqual([
        {
          left: weekend,
          right,
          rule: "payout",
          reason:
            "3 transaction(s) expected on 2026-12-07 (D+1) add up to 17500 minus fees of 350 = 17150 (minor units), " +
            "the amount of the credit, 0 day(s) apart (window ±0 days)",
          explainedDifference: { amount: 350, reason: "fees" },
        },
      ]);
      expect([result.left, result.right]).toEqual([[], []]);
    });

    it("accepts a credit within toleranceDays of the expected date", () => {
      const tolerant = new PayoutRule({ settlement: d1, toleranceDays: 1, fee: { percent: 2 } });
      const result = tolerant.match(weekend, [credit("tue", 17_150, "2026-12-08")]);

      expect(result.matches[0]?.reason).toContain("1 day(s) apart (window ±1 days)");
    });

    it("never guesses between two credits that close the same sum", () => {
      const result = rule.match(weekend, [credit("c1", 17_150, "2026-12-07"), credit("c2", 17_150, "2026-12-07")]);

      expect(result.breaks).toEqual([
        expect.objectContaining({
          type: BreakType.Ambiguous,
          reason:
            "1 group(s) of transactions and 2 credit(s) close the same sum of 17150 BRL (minor units) within ±0 days; " +
            "the rule never guesses which ones go together",
        }),
      ]);
      expect(ids(result.breaks[0]?.left ?? [])).toEqual(["fri", "sat", "sun"]);
    });

    it("never guesses between two groups whose windows close the same credit", () => {
      const tolerant = new PayoutRule({ settlement: d1, toleranceDays: 1 });
      const result = tolerant.match(
        [sale("mon", 5_000, "2026-12-07"), sale("tue", 5_000, "2026-12-08")],
        [credit("c1", 5_000, "2026-12-09")],
      );

      expect(result.breaks.map((brk) => [brk.type, ids(brk.left), ids(brk.right)])).toEqual([
        [BreakType.Ambiguous, ["mon", "tue"], ["c1"]],
      ]);
      expect(result.matches).toEqual([]);
    });

    it("matches the closing credit and leaves other credits of the day alone", () => {
      const result = rule.match(weekend, [credit("pix", 1_000, "2026-12-07"), credit("mon", 17_150, "2026-12-07")]);

      expect(result.matches.map((match) => ids(match.right))).toEqual([["mon"]]);
      expect(ids(result.right)).toEqual(["pix"]);
      expect(result.rejections).toEqual([
        {
          rule: "payout",
          txn: { source: "bank", id: "pix" },
          reason: "no group of transactions expected within ±0 days adds up to this amount",
        },
      ]);
    });

    it("names the closest credit when the group does not close the sum", () => {
      const result = rule.match(weekend, [credit("c1", 17_100, "2026-12-07"), credit("c2", 900, "2026-12-07")]);

      expect(result.rejections.filter((rejection) => rejection.txn.source === "psp")).toEqual(
        ["fri", "sat", "sun"].map((id) => ({
          rule: "payout",
          txn: { source: "psp", id },
          candidate: { source: "bank", id: "c1" },
          reason:
            "the 3 transaction(s) expected on 2026-12-07 add up to 17500 minus fees of 350 = 17150 (minor units), " +
            "but the closest credit is 17100 BRL, a difference of 50",
        })),
      );
      expect(ids(result.left)).toEqual(["fri", "sat", "sun"]);
    });

    it("names a credit with the right amount outside the window, on both sides", () => {
      const result = rule.match(weekend, [credit("c1", 17_150, "2026-12-10")]);

      expect(result.rejections).toEqual([
        {
          rule: "payout",
          txn: { source: "bank", id: "c1" },
          reason: "3 transaction(s) expected on 2026-12-07 add up to this amount, but 3 day(s) outside the ±0 day window",
        },
        ...["fri", "sat", "sun"].map((id) => ({
          rule: "payout",
          txn: { source: "psp", id },
          candidate: { source: "bank", id: "c1" },
          reason:
            "the 3 transaction(s) expected on 2026-12-07 add up to 17500 minus fees of 350 = 17150 (minor units); " +
            "a credit of that amount is on 2026-12-10, 3 day(s) outside the ±0 day window",
        })),
      ]);
    });

    it("says so when no credit is near the expected date", () => {
      const result = rule.match([sale("s1", 10_000, "2026-12-01")], [credit("c1", 9_800, "2026-12-01", undefined, "USD")]);

      expect(result.rejections.find((rejection) => rejection.txn.id === "s1")?.reason).toBe(
        "the 1 transaction(s) expected on 2026-12-02 add up to 10000 minus fees of 200 = 9800 (minor units), " +
          "and no credit within ±0 days has that amount",
      );
    });

    it("does not name a credit already matched as the closest one", () => {
      const tolerant = new PayoutRule({ settlement: d1, toleranceDays: 1, fee: { percent: 2 } });
      const result = tolerant.match([...weekend, sale("mon", 1_000, "2026-12-07")], [credit("c1", 17_150, "2026-12-07")]);

      expect(result.matches).toHaveLength(1);
      expect(result.rejections).toEqual([
        {
          rule: "payout",
          txn: { source: "psp", id: "mon" },
          reason:
            "the 1 transaction(s) expected on 2026-12-08 add up to 1000 minus fees of 20 = 980 (minor units), " +
            "and no credit within ±1 days has that amount",
        },
      ]);
    });

    it("passes on groups larger than maxGroupSize without checking them", () => {
      const small = new PayoutRule({ settlement: d1, maxGroupSize: 2 });
      const result = small.match(weekend, [credit("mon", 17_500, "2026-12-07")]);

      expect(result.matches).toEqual([]);
      expect(result.rejections.slice(0, 1)).toEqual([
        {
          rule: "payout",
          txn: { source: "psp", id: "fri" },
          reason: "the 3 transactions expected on 2026-12-07 are more than maxGroupSize (2), so their sum was not checked",
        },
      ]);
      expect([ids(result.left), ids(result.right)]).toEqual([["fri", "sat", "sun"], ["mon"]]);
    });
  });

  describe("by payout id and settlement window together", () => {
    const rule = new PayoutRule({ payoutId: byReference, settlement: d1 });

    it("groups by id first and the transactions without one by window", () => {
      const result = rule.match(
        [sale("s1", 1_000, "2026-12-01", "PO1"), sale("s2", 2_000, "2026-12-01"), sale("s3", 3_000, "2026-12-01")],
        [credit("c2", 5_000, "2026-12-02"), credit("c1", 1_000, "2026-12-02", "PO1")],
      );

      expect(result.matches.map((match) => [ids(match.left), ids(match.right)])).toEqual([
        [["s1"], ["c1"]],
        [["s2", "s3"], ["c2"]],
      ]);
    });

    it("keeps transactions with an id out of the window groups", () => {
      const result = rule.match(
        [sale("s1", 1_000, "2026-12-01", "PO1"), sale("s2", 2_000, "2026-12-01")],
        [credit("c1", 3_000, "2026-12-02")],
      );

      expect(result.matches).toEqual([]);
      expect(ids(result.left)).toEqual(["s1", "s2"]);
    });
  });

  it("keeps the input order of what it passes on and does not mutate the input", () => {
    const rule = new PayoutRule({ payoutId: byReference });
    const left = [sale("a", 1, "2026-12-01"), sale("b", 2, "2026-12-01", "PO1"), sale("c", 3, "2026-12-01")];
    const right = [credit("x", 2, "2026-12-01", "PO1"), credit("y", 9, "2026-12-01")];
    const snapshot = structuredClone([left, right]);
    const result = rule.match(left, right);

    expect([ids(result.left), ids(result.right)]).toEqual([["a", "c"], ["y"]]);
    expect([left, right]).toEqual(snapshot);
  });

  describe("explain", () => {
    const reconciler = new Reconciler({
      rules: [new PayoutRule({ settlement: d1, fee: { percent: 2 } }), new ReferenceRule()],
    });
    const sales = Array.from({ length: 12 }, (_, index) => sale(`s${index + 1}`, 1_000, "2026-12-01"));

    it("explains a sale paid in a batch", () => {
      const report = reconciler.run(sales, [credit("c1", 11_760, "2026-12-02")]);

      expect(explain(report, "s1")?.text).toBe(
        [
          "✓ s1 (psp · R$10.00 · 2026-12-01) matched",
          "  → payout matched it with c1 (bank): 12 transaction(s) expected on 2026-12-02 (D+1) add up to " +
            "12000 minus fees of 240 = 11760 (minor units), the amount of the credit, 0 day(s) apart (window ±0 days)",
        ].join("\n"),
      );
    });

    it("names the first transactions of a large batch and counts the rest", () => {
      const report = reconciler.run(sales, [credit("c1", 11_760, "2026-12-02")]);
      const verdict = explain(report, "c1")?.text.split("\n").at(-1);

      const listed = ["s1", "s10", "s11", "s12", "s2", "s3", "s4", "s5", "s6", "s7"].map((id) => `${id} (psp)`);

      expect(verdict?.startsWith(`  → payout matched it with ${listed.join(", ")} and 2 more: 12 transaction(s)`)).toBe(true);
      expect(explain(report, "c1")?.counterparts).toHaveLength(12);
    });

    it("explains a batch that did not close its sum", () => {
      const report = reconciler.run(sales.slice(0, 2), [credit("c1", 1_900, "2026-12-02")]);

      expect(explain(report, "s1")?.text).toBe(
        [
          "✗ s1 (psp · R$10.00 · 2026-12-01) did not match",
          "  • payout: near miss with c1 (bank): the 2 transaction(s) expected on 2026-12-02 add up to " +
            "2000 minus fees of 40 = 1960 (minor units), but the closest credit is 1900 BRL, a difference of 60",
          "  → missing_external: no rule found this transaction on the external (right) side",
        ].join("\n"),
      );
    });
  });

  describe("validation", () => {
    it("needs a payoutId or a settlement", () => {
      expect(() => new PayoutRule()).toThrow('PayoutRule: give a "payoutId", a "settlement" or both.');
    });

    it.each([
      [{ payoutId: "reference" }, '"payoutId"'],
      [{ payoutId: { left: byReference } }, '"payoutId"'],
      [{ payoutId: null }, '"payoutId"'],
      [{ settlement: { calendar: {}, days: 1 } }, '"settlement"'],
      [{ settlement: { calendar: calendars.br(), days: -1 } }, '"settlement"'],
      [{ settlement: null }, '"settlement"'],
      [{ payoutId: byReference, maxGroupSize: 0 }, '"maxGroupSize"'],
      [{ payoutId: byReference, maxGroupSize: 1.5 }, '"maxGroupSize"'],
      [{ payoutId: byReference, toleranceDays: -1 }, '"toleranceDays"'],
      [{ payoutId: byReference, fee: 2 }, '"fee" must be a FeeRule or { percent, fixed, rounding }, got number'],
      [{ payoutId: byReference, fee: null }, "got null"],
      [{ payoutId: byReference, fee: { percent: 101 } }, '"percent"'],
    ])("throws a TypeError for %p", (options, message) => {
      expect(() => new PayoutRule(options as unknown as PayoutRuleOptions)).toThrow(message);
    });

    it("keeps its own copy of the settlement", () => {
      const settlement = { calendar: calendars.br(), days: 2 };
      const rule = new PayoutRule({ settlement });
      settlement.days = 5;

      expect(rule.settlement?.days).toBe(2);
      expect(Object.isFrozen(rule.settlement)).toBe(true);
    });
  });

  describe("performance", () => {
    const SIZE = 100_000;
    const DAYS = 500;
    const GROUPS = 1_000;
    const TIME_BUDGET_MS = 2_000;
    const FIRST_DAY = Date.parse("2026-01-01");
    const MS_PER_DAY = 86_400_000;
    const dateOf = (index: number) => new Date(FIRST_DAY + (index % DAYS) * MS_PER_DAY).toISOString().slice(0, 10);

    it(`groups ${SIZE} transactions by settlement window in O(n log n)`, () => {
      const rule = new PayoutRule({ settlement: d1, fee: { percent: 2 } });
      const left = Array.from({ length: SIZE }, (_, index) => sale(`s${index}`, 10_000, dateOf(index)));
      const totals = new Map<string, number>();
      const expectedOf = (date: string) => d1.calendar.addBusinessDays(date, d1.days);
      left.forEach((item) => totals.set(expectedOf(item.date), (totals.get(expectedOf(item.date)) ?? 0) + 9_800));
      const right = [...totals].map(([date, amount], index) => credit(`c${index}`, amount, date));

      const start = performance.now();
      const result = rule.match(left, right);
      const elapsed = performance.now() - start;

      expect(result.left).toEqual([]);
      expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
    });

    it(`groups ${SIZE} transactions by payout id in linear time`, () => {
      const rule = new PayoutRule({ payoutId: byReference, fee: { percent: 2 } });
      const left = Array.from({ length: SIZE }, (_, index) => sale(`s${index}`, 10_000, "2026-12-01", `PO${index % GROUPS}`));
      const right = Array.from({ length: GROUPS }, (_, index) =>
        credit(`c${index}`, (SIZE / GROUPS) * 9_800, "2026-12-02", `PO${index}`),
      );

      const start = performance.now();
      const result = rule.match(left, right);
      const elapsed = performance.now() - start;

      expect(result.matches).toHaveLength(GROUPS);
      expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
    });
  });
});
