import { AmountDateRule, BreakType, Rule } from "../../index.js";
import type { AmountDateRuleOptions, Txn } from "../../index.js";

const txn = (
  source: string,
  id: string,
  amount: number,
  date: string,
  currency = "BRL",
): Txn => ({
  id,
  source,
  amount,
  currency,
  date,
});

const ledger = (id: string, amount: number, date: string, currency?: string) =>
  txn("ledger", id, amount, date, currency);
const bank = (id: string, amount: number, date: string, currency?: string) =>
  txn("bank", id, amount, date, currency);

const ids = (list: readonly Txn[]) => list.map((t) => t.id);
const pairs = (rule: AmountDateRule, left: Txn[], right: Txn[]) =>
  rule
    .match(left, right)
    .matches.map((match) => [...ids(match.left), ...ids(match.right)]);

describe("AmountDateRule", () => {
  const sameDay = new AmountDateRule();
  const twoDays = new AmountDateRule({ toleranceDays: 2 });

  it("is a Rule named amount-date", () => {
    expect(sameDay).toBeInstanceOf(Rule);
    expect(sameDay.name).toBe("amount-date");
  });

  describe("toleranceDays option", () => {
    it("defaults to 0", () => {
      expect(sameDay.toleranceDays).toBe(0);
    });

    it("keeps the configured value", () => {
      expect(twoDays.toleranceDays).toBe(2);
    });

    it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, "2"])(
      "throws a TypeError for %p",
      (value) => {
        const options = {
          toleranceDays: value,
        } as unknown as AmountDateRuleOptions;

        expect(() => new AmountDateRule(options)).toThrow(TypeError);
      },
    );
  });

  it("matches the same amount and currency on the same day", () => {
    const result = sameDay.match(
      [ledger("pay_1", 1000, "2026-12-03")],
      [bank("stmt_1", 1000, "2026-12-03")],
    );

    expect(result.matches).toEqual([
      {
        left: [ledger("pay_1", 1000, "2026-12-03")],
        right: [bank("stmt_1", 1000, "2026-12-03")],
        rule: "amount-date",
        reason: "same amount and currency, 0 day(s) apart (window ±0 days)",
      },
    ]);
    expect(result.left).toEqual([]);
    expect(result.right).toEqual([]);
  });

  it("matches dates inside the window, before or after", () => {
    expect(
      pairs(
        twoDays,
        [ledger("pay_1", 1000, "2026-12-03")],
        [bank("stmt_1", 1000, "2026-12-04")],
      ),
    ).toEqual([["pay_1", "stmt_1"]]);
    expect(
      pairs(
        twoDays,
        [ledger("pay_1", 1000, "2026-12-03")],
        [bank("stmt_1", 1000, "2026-12-02")],
      ),
    ).toEqual([["pay_1", "stmt_1"]]);
  });

  it.each([
    ["exactly at the upper limit", "2026-12-05", true],
    ["exactly at the lower limit", "2026-12-01", true],
    ["one day past the upper limit", "2026-12-06", false],
    ["one day before the lower limit", "2026-11-30", false],
  ])("handles a bank date %s", (_case, date, matches) => {
    const result = twoDays.match(
      [ledger("pay_1", 1000, "2026-12-03")],
      [bank("stmt_1", 1000, date)],
    );

    expect(result.matches).toHaveLength(matches ? 1 : 0);
  });

  it("counts days across month and year boundaries", () => {
    expect(
      pairs(
        twoDays,
        [ledger("pay_1", 1000, "2026-12-31")],
        [bank("stmt_1", 1000, "2027-01-02")],
      ),
    ).toEqual([["pay_1", "stmt_1"]]);
  });

  it("does not match different amounts", () => {
    const result = sameDay.match(
      [ledger("pay_1", 1000, "2026-12-03")],
      [bank("stmt_1", 1001, "2026-12-03")],
    );

    expect(result.matches).toEqual([]);
    expect(ids(result.left)).toEqual(["pay_1"]);
    expect(ids(result.right)).toEqual(["stmt_1"]);
  });

  it("does not match the same amount in different currencies", () => {
    const result = sameDay.match(
      [ledger("pay_1", 1000, "2026-12-03", "BRL")],
      [bank("stmt_1", 1000, "2026-12-03", "USD")],
    );

    expect(result.matches).toEqual([]);
    expect(result.breaks).toEqual([]);
  });

  describe("ambiguity", () => {
    it("reports every candidate as ambiguous when a transaction has two", () => {
      const result = twoDays.match(
        [ledger("pay_1", 1000, "2026-12-03")],
        [
          bank("stmt_1", 1000, "2026-12-02"),
          bank("stmt_2", 1000, "2026-12-04"),
        ],
      );

      expect(result.matches).toEqual([]);
      expect(result.breaks).toHaveLength(1);
      expect(result.breaks[0]?.type).toBe(BreakType.Ambiguous);
      expect(ids(result.breaks[0]?.left ?? [])).toEqual(["pay_1"]);
      expect(ids(result.breaks[0]?.right ?? [])).toEqual(["stmt_1", "stmt_2"]);
      expect(result.breaks[0]?.reason).toContain("never guesses");
      expect(result.left).toEqual([]);
      expect(result.right).toEqual([]);
    });

    it("reports ambiguous when two transactions compete for the same candidate", () => {
      const result = twoDays.match(
        [
          ledger("pay_1", 1000, "2026-12-02"),
          ledger("pay_2", 1000, "2026-12-04"),
        ],
        [bank("stmt_1", 1000, "2026-12-03")],
      );

      expect(result.breaks.map((b) => b.type)).toEqual([BreakType.Ambiguous]);
      expect(ids(result.breaks[0]?.left ?? [])).toEqual(["pay_1", "pay_2"]);
    });

    it("pulls a whole chain of overlapping windows into one ambiguous break", () => {
      const result = twoDays.match(
        [
          ledger("pay_1", 1000, "2026-12-01"),
          ledger("pay_2", 1000, "2026-12-05"),
        ],
        [
          bank("stmt_1", 1000, "2026-12-03"),
          bank("stmt_2", 1000, "2026-12-07"),
        ],
      );

      expect(result.breaks).toHaveLength(1);
      expect(ids(result.breaks[0]?.left ?? [])).toEqual(["pay_1", "pay_2"]);
      expect(ids(result.breaks[0]?.right ?? [])).toEqual(["stmt_1", "stmt_2"]);
    });

    it("does not treat a same-side neighbor without a shared candidate as ambiguity", () => {
      const oneDay = new AmountDateRule({ toleranceDays: 1 });
      const result = oneDay.match(
        [
          ledger("pay_1", 1000, "2026-12-01"),
          ledger("pay_2", 1000, "2026-12-02"),
        ],
        [bank("stmt_1", 1000, "2026-12-03")],
      );

      expect(result.breaks).toEqual([]);
      expect(
        result.matches.map((match) => [
          ...ids(match.left),
          ...ids(match.right),
        ]),
      ).toEqual([["pay_2", "stmt_1"]]);
      expect(ids(result.left)).toEqual(["pay_1"]);
    });

    it("resolves separate clusters of the same amount independently", () => {
      expect(
        pairs(
          sameDay,
          [
            ledger("pay_1", 1000, "2026-12-01"),
            ledger("pay_2", 1000, "2026-12-10"),
          ],
          [
            bank("stmt_2", 1000, "2026-12-10"),
            bank("stmt_1", 1000, "2026-12-01"),
          ],
        ),
      ).toEqual([
        ["pay_1", "stmt_1"],
        ["pay_2", "stmt_2"],
      ]);
    });
  });

  describe("near misses", () => {
    it("records the closest same-amount transaction outside the window and how far it is", () => {
      const result = twoDays.match(
        [ledger("pay_1", 1000, "2026-12-03")],
        [bank("stmt_1", 1000, "2026-12-06")],
      );

      expect(result.rejections).toEqual([
        {
          rule: "amount-date",
          txn: { source: "ledger", id: "pay_1" },
          candidate: { source: "bank", id: "stmt_1" },
          reason:
            "same amount and currency on 2026-12-06, but 1 day(s) outside the ±2 day window",
        },
        {
          rule: "amount-date",
          txn: { source: "bank", id: "stmt_1" },
          candidate: { source: "ledger", id: "pay_1" },
          reason:
            "same amount and currency on 2026-12-03, but 1 day(s) outside the ±2 day window",
        },
      ]);
    });

    it.each([
      ["before is closer", ["2026-11-29", "2026-12-20"], "stmt_a"],
      ["after is closer", ["2026-11-01", "2026-12-08"], "stmt_b"],
      [
        "both are equally far: the earlier date wins",
        ["2026-11-28", "2026-12-08"],
        "stmt_a",
      ],
      ["only one after", ["2026-12-20"], "stmt_a"],
    ])("picks the nearest candidate when %s", (_case, dates, expected) => {
      const right = dates.map((date, index) =>
        bank(index === 0 ? "stmt_a" : "stmt_b", 1000, date),
      );
      const result = twoDays.match(
        [ledger("pay_1", 1000, "2026-12-03")],
        right,
      );

      expect(result.rejections[0]?.candidate?.id).toBe(expected);
    });

    it("says nothing was found when no same-amount transaction exists on the other side", () => {
      const result = sameDay.match([ledger("pay_1", 1000, "2026-12-03")], []);

      expect(result.rejections).toEqual([
        {
          rule: "amount-date",
          txn: { source: "ledger", id: "pay_1" },
          reason:
            "no transaction with the same amount and currency on the other side",
        },
      ]);
      expect(ids(result.left)).toEqual(["pay_1"]);
    });
  });

  it("keeps the input order of the remaining transactions", () => {
    const result = sameDay.match(
      [
        ledger("pay_3", 3, "2026-12-03"),
        ledger("pay_1", 1, "2026-12-01"),
        ledger("pay_2", 2, "2026-12-02"),
      ],
      [bank("stmt_1", 1, "2026-12-01")],
    );

    expect(ids(result.left)).toEqual(["pay_3", "pay_2"]);
  });

  it("is deterministic and does not mutate the input", () => {
    const left = [
      ledger("pay_2", 1000, "2026-12-05"),
      ledger("pay_1", 1000, "2026-12-01"),
    ];
    const right = [
      bank("stmt_1", 1000, "2026-12-02"),
      bank("stmt_2", 1000, "2026-12-09"),
    ];
    const snapshot = structuredClone([left, right]);

    expect(twoDays.match(left, right)).toEqual(twoDays.match(left, right));
    expect([left, right]).toEqual(snapshot);
  });

  describe("performance", () => {
    const SIZE = 100_000;
    const TIME_BUDGET_MS = 2_000;
    const FIRST_DAY = Date.parse("2026-01-01");
    const MS_PER_DAY = 86_400_000;

    const dateOf = (offset: number) =>
      new Date(FIRST_DAY + offset * MS_PER_DAY)
        .toISOString()
        .slice(0, "YYYY-MM-DD".length);

    it(`matches ${SIZE} transactions per side in O(n log n)`, () => {
      const left = Array.from({ length: SIZE }, (_, i) =>
        ledger(`pay_${i}`, i, dateOf(i % 365)),
      );
      const right = Array.from({ length: SIZE }, (_, i) =>
        bank(`stmt_${i}`, SIZE - 1 - i, dateOf((SIZE - 1 - i) % 365)),
      );

      const start = performance.now();
      const result = twoDays.match(left, right);
      const elapsed = performance.now() - start;

      expect(result.matches).toHaveLength(SIZE);
      expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
    });
  });
});
