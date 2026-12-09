import { BreakType, explain, FeeRule, Reconciler, ReferenceRule, Rounding } from "confere";
import type { FeeRuleOptions } from "confere";
import { createBuilders } from "confere/testing";

const { txn } = createBuilders({ date: "2026-12-01" });

const sale = (id: string, amount: number, date?: string, reference?: string) =>
  txn({ source: "shop", id, amount, date, reference });
const payout = (id: string, amount: number, date?: string, reference?: string) =>
  txn({ source: "psp", id, amount, date, reference });

describe("FeeRule", () => {
  describe("fee", () => {
    it.each([
      ["a percentage", { percent: 3.99 }, 10_000, 399],
      ["a fixed fee", { fixed: 50 }, 10_000, 50],
      ["both", { percent: 3.99, fixed: 50 }, 10_000, 449],
      ["a whole percentage", { percent: 2 }, 12_345, 247],
    ])("charges %s", (_label, options: FeeRuleOptions, amount, fee) => {
      expect(new FeeRule(options).feeOf(amount)).toBe(fee);
    });

    it.each([
      [Rounding.HalfUp, 100, 3],
      [Rounding.HalfEven, 100, 2],
      [Rounding.HalfEven, 300, 8],
      [Rounding.HalfEven, 140, 4],
      [Rounding.HalfEven, 130, 3],
      [Rounding.HalfEven, 150, 4],
      [Rounding.Down, 100, 2],
      [Rounding.Up, 100, 3],
    ])("rounds a half exactly with %s: 2.5%% of %i is %i", (rounding, amount, fee) => {
      expect(new FeeRule({ percent: 2.5, rounding }).feeOf(amount)).toBe(fee);
    });

    it.each([
      [Rounding.HalfUp, 4_999, 125],
      [Rounding.HalfUp, 4_980, 125],
      [Rounding.HalfUp, 4_979, 124],
      [Rounding.Down, 4_999, 124],
      [Rounding.Up, 4_961, 125],
      [Rounding.Up, 4_960, 124],
    ])("rounds next to the limit with %s: 2.5%% of %i is %i", (rounding, amount, fee) => {
      expect(new FeeRule({ percent: 2.5, rounding }).feeOf(amount)).toBe(fee);
    });

    it("has no float error: 1.15% of 3000 is exactly 34.5, so half-up gives 35", () => {
      expect(Math.round((3_000 * 1.15) / 100)).toBe(34);
      expect(new FeeRule({ percent: 1.15 }).feeOf(3_000)).toBe(35);
    });

    it("stays exact for the largest safe amounts", () => {
      expect(new FeeRule({ percent: 0.000001, rounding: Rounding.Down }).feeOf(Number.MAX_SAFE_INTEGER)).toBe(90_071_992);
    });

    it("uses half-up and the same day by default", () => {
      const rule = new FeeRule({ percent: 1 });

      expect([rule.rounding, rule.toleranceDays, rule.fixed, rule.percent, rule.sameReference]).toEqual([
        Rounding.HalfUp,
        0,
        0,
        1,
        false,
      ]);
    });
  });

  describe("match", () => {
    const rule = new FeeRule({ percent: 3.99, toleranceDays: 1 });

    it("matches the sale with the payout after the fee and records the fee", () => {
      const result = rule.match([sale("s1", 10_000)], [payout("p1", 9_601, "2026-12-02")]);

      expect(result.matches).toEqual([
        {
          left: [sale("s1", 10_000)],
          right: [payout("p1", 9_601, "2026-12-02")],
          rule: "fee",
          reason: "amount minus a fee of 399 (minor units) matches, 1 day(s) apart (window ±1 days)",
          explainedDifference: { amount: 399, reason: "fee" },
        },
      ]);
    });

    it("does not match the gross amount", () => {
      const result = rule.match([sale("s1", 10_000)], [payout("p1", 10_000)]);

      expect(result.matches).toEqual([]);
      expect(result.rejections.map((rejection) => rejection.reason)).toEqual([
        "no transaction on the other side with the amount after the fee",
        "no transaction on the other side with the amount after the fee",
      ]);
    });

    it("records a near miss outside the window", () => {
      const result = rule.match([sale("s1", 10_000)], [payout("p1", 9_601, "2026-12-05")]);

      expect(result.rejections[0]).toEqual({
        rule: "fee",
        txn: { source: "shop", id: "s1" },
        candidate: { source: "psp", id: "p1" },
        reason: "amount after the fee matches on 2026-12-05, but 3 day(s) outside the ±1 day window",
      });
    });

    it("never guesses between two candidates", () => {
      const result = rule.match([sale("s1", 10_000)], [payout("p1", 9_601), payout("p2", 9_601)]);

      expect(result.breaks).toEqual([
        expect.objectContaining({
          type: BreakType.Ambiguous,
          reason:
            "1 transaction(s) on the left and 2 on the right match after the fee within ±1 days; " +
            "the rule never guesses which ones go together",
        }),
      ]);
    });

    it("passes refunds and zero amounts on untouched", () => {
      const result = rule.match([sale("r1", -10_000), sale("z1", 0)], [payout("p1", -10_399)]);

      expect(result.left.map((txn) => txn.id)).toEqual(["r1", "z1"]);
      expect(result.rejections.map((rejection) => rejection.txn.id)).toEqual(["p1"]);
    });

    it("with sameReference, only pairs the same reference and passes the rest on", () => {
      const byReference = new FeeRule({ percent: 3.99, sameReference: true });
      const result = byReference.match(
        [sale("s1", 10_000, "2026-12-01", "E1"), sale("s2", 10_000, "2026-12-01", "E2"), sale("s3", 10_000)],
        [payout("p1", 9_601, "2026-12-01", "E2"), payout("p2", 9_601)],
      );

      expect(result.matches.map((match) => [match.left[0]?.id, match.right[0]?.id])).toEqual([["s2", "p1"]]);
      expect(result.rejections.find((rejection) => rejection.txn.id === "s1")?.reason).toBe(
        "no transaction on the other side with the same reference and the amount after the fee",
      );
      expect(result.left.map((txn) => txn.id)).toEqual(["s1", "s3"]);
      expect(result.right.map((txn) => txn.id)).toEqual(["p2"]);
    });
  });

  it("normalizes references with sameReference", () => {
    const rule = new FeeRule({ percent: 3.99, sameReference: true, normalize: true });
    const result = rule.match([sale("s1", 10_000, "2026-12-01", " e1 ")], [payout("p1", 9_601, "2026-12-01", "E1")]);

    expect(result.matches).toHaveLength(1);
  });

  it("runs before ReferenceRule to keep a referenced fee from becoming an amount mismatch", () => {
    const reconciler = new Reconciler({
      rules: [new FeeRule({ percent: 3.99, sameReference: true }), new ReferenceRule()],
    });
    const report = reconciler.run([sale("s1", 10_000, "2026-12-01", "E1")], [payout("p1", 9_601, "2026-12-01", "E1")]);

    expect(report.matches.map((match) => match.rule)).toEqual(["fee"]);
    expect(explain(report, "s1")?.text).toBe(
      [
        "✓ s1 (shop · R$100.00 · 2026-12-01) matched",
        "  → fee matched it with p1 (psp): amount minus a fee of 399 (minor units) matches, 0 day(s) apart (window ±0 days)",
      ].join("\n"),
    );
  });

  describe("sales whose fee takes it all", () => {
    it("never pairs a sale with a debit when the fee is as large as the sale", () => {
      const rule = new FeeRule({ fixed: 50 });
      const result = rule.match([sale("sale", 10)], [payout("debit", -40)]);

      expect(result.matches).toEqual([]);
      expect(result.left.map((txn) => txn.id)).toEqual(["sale"]);
    });

    it.each([-1, 1.5, Number.NaN])("throws a TypeError from feeOf for %p", (amount) => {
      expect(() => new FeeRule({ percent: 1 }).feeOf(amount)).toThrow(TypeError);
    });

    it("throws a TypeError for a percent that is not a number", () => {
      expect(() => new FeeRule({ percent: "0" as unknown as number })).toThrow(TypeError);
    });
  });

  describe("validation", () => {
    it("needs a fee", () => {
      expect(() => new FeeRule()).toThrow('FeeRule: give a "percent", a "fixed" fee or both');
    });

    it.each([
      [{}, "give a"],
      [{ percent: 0, fixed: 0 }, "give a"],
      [{ percent: -1 }, '"percent"'],
      [{ percent: 101 }, '"percent"'],
      [{ percent: 0.0000001 }, '"percent"'],
      [{ percent: Number.NaN }, '"percent"'],
      [{ fixed: -1 }, '"fixed"'],
      [{ fixed: 0.5 }, '"fixed"'],
      [{ fixed: 10, rounding: "nearest" }, '"rounding"'],
      [{ fixed: 10, sameReference: "yes" }, '"sameReference"'],
      [{ fixed: 10, toleranceDays: -1 }, '"toleranceDays"'],
      [{ fixed: 10, normalize: "yes" }, '"normalize"'],
    ])("throws a TypeError for %p", (options, message) => {
      expect(() => new FeeRule(options as FeeRuleOptions)).toThrow(message);
    });
  });
});
