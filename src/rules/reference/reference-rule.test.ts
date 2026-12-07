import { BreakType, ReferenceRule, Rule } from "confere";
import type { ReferenceRuleOptions, Txn } from "confere";

const txn = (
  source: string,
  id: string,
  amount: number,
  reference?: string,
  currency = "BRL",
): Txn => ({
  id,
  source,
  amount,
  currency,
  date: "2026-12-03",
  ...(reference === undefined ? {} : { reference }),
});

const ledger = (
  id: string,
  amount: number,
  reference?: string,
  currency?: string,
) => txn("ledger", id, amount, reference, currency);
const bank = (
  id: string,
  amount: number,
  reference?: string,
  currency?: string,
) => txn("bank", id, amount, reference, currency);

const ids = (list: readonly Txn[]) => list.map((t) => t.id);

describe("ReferenceRule", () => {
  const rule = new ReferenceRule();

  it("is a Rule named reference", () => {
    expect(rule).toBeInstanceOf(Rule);
    expect(rule.name).toBe("reference");
  });

  it("matches one transaction on each side with the same reference and amount", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1")],
      [bank("stmt_1", 1000, "E1")],
    );

    expect(result.matches).toEqual([
      {
        left: [ledger("pay_1", 1000, "E1")],
        right: [bank("stmt_1", 1000, "E1")],
        rule: "reference",
        reason: 'same reference "E1" and same amount',
      },
    ]);
    expect(result.breaks).toEqual([]);
    expect(result.left).toEqual([]);
    expect(result.right).toEqual([]);
  });

  it("reports amount_mismatch when the reference is the same but the amount differs", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1")],
      [bank("stmt_1", 900, "E1")],
    );

    expect(result.matches).toEqual([]);
    expect(result.breaks).toEqual([
      {
        type: BreakType.AmountMismatch,
        left: [ledger("pay_1", 1000, "E1")],
        right: [bank("stmt_1", 900, "E1")],
        reason:
          'same reference "E1", but amounts differ: 1000 vs 900 BRL (minor units)',
      },
    ]);
    expect(result.left).toEqual([]);
    expect(result.right).toEqual([]);
  });

  it("reports ambiguous when a reference has more than one candidate on the other side", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1")],
      [bank("stmt_1", 1000, "E1"), bank("stmt_2", 1000, "E1")],
    );

    expect(result.matches).toEqual([]);
    expect(result.breaks).toHaveLength(1);
    expect(result.breaks[0]?.type).toBe(BreakType.Ambiguous);
    expect(ids(result.breaks[0]?.left ?? [])).toEqual(["pay_1"]);
    expect(ids(result.breaks[0]?.right ?? [])).toEqual(["stmt_1", "stmt_2"]);
    expect(result.breaks[0]?.reason).toContain("never guesses");
  });

  it("reports ambiguous when the same reference repeats on both sides", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1"), ledger("pay_2", 1000, "E1")],
      [bank("stmt_1", 1000, "E1"), bank("stmt_2", 1000, "E1")],
    );

    expect(result.breaks.map((b) => b.type)).toEqual([BreakType.Ambiguous]);
    expect(result.left).toEqual([]);
    expect(result.right).toEqual([]);
  });

  it("passes transactions without a reference on untouched", () => {
    const left = [ledger("pay_1", 1000)];
    const right = [bank("stmt_1", 1000)];
    const result = rule.match(left, right);

    expect(result.matches).toEqual([]);
    expect(result.breaks).toEqual([]);
    expect(result.rejections).toEqual([]);
    expect(result.left).toEqual(left);
    expect(result.right).toEqual(right);
  });

  it("treats an empty reference as no reference", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "")],
      [bank("stmt_1", 1000, "")],
    );

    expect(result.matches).toEqual([]);
    expect(ids(result.left)).toEqual(["pay_1"]);
  });

  it("does not match the same reference in different currencies", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1", "BRL")],
      [bank("stmt_1", 1000, "E1", "USD")],
    );

    expect(result.matches).toEqual([]);
    expect(result.breaks).toEqual([]);
    expect(ids(result.left)).toEqual(["pay_1"]);
    expect(ids(result.right)).toEqual(["stmt_1"]);
  });

  it("records a rejection when the reference is not found on the other side", () => {
    const result = rule.match(
      [ledger("pay_1", 1000, "E1")],
      [bank("stmt_1", 1000, "E2")],
    );

    expect(result.rejections).toEqual([
      {
        rule: "reference",
        txn: { source: "ledger", id: "pay_1" },
        reason: 'reference "E1" not found on the other side',
      },
      {
        rule: "reference",
        txn: { source: "bank", id: "stmt_1" },
        reason: 'reference "E2" not found on the other side',
      },
    ]);
    expect(ids(result.left)).toEqual(["pay_1"]);
    expect(ids(result.right)).toEqual(["stmt_1"]);
  });

  it("keeps the input order of the remaining transactions", () => {
    const result = rule.match(
      [
        ledger("pay_1", 1, "A"),
        ledger("pay_2", 2),
        ledger("pay_3", 3, "C"),
        ledger("pay_4", 4),
      ],
      [bank("stmt_3", 3, "C")],
    );

    expect(ids(result.left)).toEqual(["pay_1", "pay_2", "pay_4"]);
  });

  it("does not mutate the input", () => {
    const left = [ledger("pay_1", 1000, "E1"), ledger("pay_2", 2000)];
    const right = [bank("stmt_1", 1000, "E1")];
    const snapshot = structuredClone([left, right]);

    rule.match(left, right);

    expect([left, right]).toEqual(snapshot);
  });

  describe("normalize option", () => {
    it("is off by default: references are compared exactly", () => {
      const result = rule.match(
        [ledger("pay_1", 1000, " e1 ")],
        [bank("stmt_1", 1000, "E1")],
      );

      expect(rule.normalize).toBe(false);
      expect(result.matches).toEqual([]);
    });

    it("trims and uppercases references when on", () => {
      const normalizing = new ReferenceRule({ normalize: true });
      const result = normalizing.match(
        [ledger("pay_1", 1000, " e1 ")],
        [bank("stmt_1", 1000, "E1")],
      );

      expect(normalizing.normalize).toBe(true);
      expect(result.matches).toHaveLength(1);
    });

    it("treats a blank reference as no reference when on", () => {
      const normalizing = new ReferenceRule({ normalize: true });
      const result = normalizing.match(
        [ledger("pay_1", 1000, "   ")],
        [bank("stmt_1", 1000, "")],
      );

      expect(result.rejections).toEqual([]);
      expect(ids(result.left)).toEqual(["pay_1"]);
    });

    it("accepts a function, e.g. keeping only digits", () => {
      const digits = (reference: string) => reference.replace(/\D/g, "");
      const rule = new ReferenceRule({ normalize: digits });
      const result = rule.match([ledger("pay_1", 1000, "123/456-7")], [bank("stmt_1", 1000, "1234567")]);

      expect(rule.normalize).toBe(digits);
      expect(result.matches).toHaveLength(1);
    });

    it("throws a TypeError when it is not a boolean", () => {
      const options = { normalize: "yes" } as unknown as ReferenceRuleOptions;

      expect(() => new ReferenceRule(options)).toThrow(TypeError);
    });
  });

  describe("performance", () => {
    const SIZE = 100_000;
    const TIME_BUDGET_MS = 2_000;

    it(`matches ${SIZE} transactions per side in linear time`, () => {
      const left = Array.from({ length: SIZE }, (_, i) =>
        ledger(`pay_${i}`, i, `ref_${i}`),
      );
      const right = Array.from({ length: SIZE }, (_, i) =>
        bank(`stmt_${i}`, SIZE - 1 - i, `ref_${SIZE - 1 - i}`),
      );

      const start = performance.now();
      const result = rule.match(left, right);
      const elapsed = performance.now() - start;

      expect(result.matches).toHaveLength(SIZE);
      expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
    });
  });
});
