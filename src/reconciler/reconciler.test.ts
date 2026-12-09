import { AmountDateRule, BreakType, ConfereError, DuplicateField, ErrorCode, Reconciler, ReferenceRule, Rule, RuleOutcome } from "confere";
import type { Report, RuleResult, Txn } from "confere";
import { txn } from "confere/testing";

interface Payment {
  readonly orderId: string;
}

interface StatementLine {
  readonly line: number;
}

const payment = (id: string, amount: number, date: string, reference?: string) =>
  txn<Payment>({ id, amount, date, reference, original: { orderId: `ord_${id}` } });

const line = (id: string, amount: number, date: string, reference?: string) =>
  txn<StatementLine>({
    source: "bank",
    id,
    amount,
    date,
    reference,
    original: { line: Number(id.replace("stmt_", "")) },
  });

const payments = [
  payment("pay_1", 10_000, "2026-12-01", "E1"),
  payment("pay_2", 5_000, "2026-12-01", "E2"),
  payment("pay_3", 25_000, "2026-12-02"),
  payment("pay_4", 10_000, "2026-12-01", "E1"),
  payment("pay_5", 30_000, "2026-12-05"),
  payment("pay_6", 1_500, "2026-12-04"),
  payment("pay_7", 1_500, "2026-12-04"),
];

const statement = [
  line("stmt_1", 10_000, "2026-12-01", "E1"),
  line("stmt_2", 4_990, "2026-12-01", "E2"),
  line("stmt_3", 25_000, "2026-12-03"),
  line("stmt_4", 1_500, "2026-12-04"),
  line("stmt_5", 990, "2026-12-05"),
];

const reconciler = new Reconciler({
  rules: [new ReferenceRule(), new AmountDateRule({ toleranceDays: 2 })],
});

const ids = (list: readonly Txn<unknown>[]) => list.map((t) => t.id);
const absoluteTotal = (list: readonly Txn<unknown>[]) =>
  list.reduce((sum, t) => sum + Math.abs(t.amount), 0);
const placedIn = (report: Report<unknown, unknown>) =>
  [...report.matches, ...report.breaks].flatMap((group) => [
    ...group.left,
    ...group.right,
  ]);

class LossyRule extends Rule {
  readonly name = "lossy";

  match<TLeft, TRight>(
    _left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): RuleResult<TLeft, TRight> {
    return { matches: [], breaks: [], rejections: [], left: [], right };
  }
}

class EchoTwiceRule extends Rule {
  readonly name = "echo-twice";

  match<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): RuleResult<TLeft, TRight> {
    return {
      matches: [],
      breaks: [],
      rejections: [],
      left: [...left, ...left],
      right,
    };
  }
}

class InventingRule extends Rule {
  readonly name = "inventing";

  match<TLeft, TRight>(
    left: readonly Txn<TLeft>[],
    right: readonly Txn<TRight>[],
  ): RuleResult<TLeft, TRight> {
    const [first, ...rest] = left;
    const invented = first && { ...first };
    return {
      matches: [],
      breaks: [],
      rejections: [],
      left: invented ? [invented, ...rest] : [],
      right,
    };
  }
}

describe("Reconciler", () => {
  describe("configuration", () => {
    it.each([
      [[]],
      [undefined],
      ["reference"],
      [[{ name: "", match: () => ({}) }]],
      [[{ name: "no-match" }]],
      [[null]],
    ])("throws a TypeError when rules is %p", (rules) => {
      expect(() => new Reconciler({ rules } as never)).toThrow(TypeError);
    });

    it("throws a TypeError for invalid duplicate options at construction", () => {
      expect(
        () =>
          new Reconciler({
            rules: [new ReferenceRule()],
            duplicates: { fields: ["sideways"] },
          } as never),
      ).toThrow(TypeError);
    });

    it("freezes the configuration", () => {
      const rules: Rule[] = [new ReferenceRule()];
      const configured = new Reconciler({
        rules,
        duplicates: { fields: [DuplicateField.Amount] },
      });

      rules.push(new AmountDateRule());

      expect(configured.rules).toHaveLength(1);
      expect(Object.isFrozen(configured.rules)).toBe(true);
      expect(Object.isFrozen(configured.duplicates)).toBe(true);
      expect(Object.isFrozen(configured.duplicates.fields)).toBe(true);
    });

    it("defaults to finding duplicates by reference only", () => {
      expect(reconciler.duplicates).toEqual({ fields: [] });
    });
  });

  describe("payments × bank statement", () => {
    const report = reconciler.run(payments, statement);
    const breakOf = (type: BreakType) =>
      report.breaks.filter((brk) => brk.type === type);

    it("matches by reference first, then by amount and date", () => {
      expect(
        report.matches.map((match) => [
          match.rule,
          ...ids(match.left),
          ...ids(match.right),
        ]),
      ).toEqual([
        ["reference", "pay_1", "stmt_1"],
        ["amount-date", "pay_3", "stmt_3"],
      ]);
    });

    it("reports a repeated payment as a duplicate, keeping the first one in matching", () => {
      expect(breakOf(BreakType.Duplicate).map((brk) => ids(brk.left))).toEqual([
        ["pay_4"],
      ]);
    });

    it("reports the same reference with a different amount as amount_mismatch", () => {
      expect(
        breakOf(BreakType.AmountMismatch).map((brk) => [
          ...ids(brk.left),
          ...ids(brk.right),
        ]),
      ).toEqual([["pay_2", "stmt_2"]]);
    });

    it("never guesses between two payments that fit the same statement line", () => {
      expect(
        breakOf(BreakType.Ambiguous).map((brk) => [
          ...ids(brk.left),
          ...ids(brk.right),
        ]),
      ).toEqual([["pay_6", "pay_7", "stmt_4"]]);
    });

    it("classifies leftovers as missing_external (left) and missing_internal (right)", () => {
      expect(
        breakOf(BreakType.MissingExternal).map((brk) => ids(brk.left)),
      ).toEqual([["pay_5"]]);
      expect(
        breakOf(BreakType.MissingInternal).map((brk) => ids(brk.right)),
      ).toEqual([["stmt_5"]]);
    });

    it("summarizes matches, breaks per type and the unexplained amount per currency", () => {
      expect(report.summary).toEqual({
        matches: 2,
        breaks: 5,
        breaksByType: {
          missing_external: 1,
          missing_internal: 1,
          amount_mismatch: 1,
          duplicate: 1,
          ambiguous: 1,
          pending_settlement: 0,
        },
        unexplained: {
          BRL: 10_000 + 5_000 + 4_990 + 1_500 + 1_500 + 1_500 + 30_000 + 990,
        },
      });
    });

    it("places every input transaction exactly once", () => {
      const placed = placedIn(report);

      expect(placed).toHaveLength(payments.length + statement.length);
      expect(new Set(placed).size).toBe(placed.length);
    });

    it("adds up: matched + unexplained amounts equal the input total", () => {
      const matched = absoluteTotal(
        report.matches.flatMap((match) => [...match.left, ...match.right]),
      );
      const unexplained = report.summary.unexplained.BRL ?? 0;

      expect(matched + unexplained).toBe(
        absoluteTotal([...payments, ...statement]),
      );
    });

    it("keeps the original records typed", () => {
      const firstMatch = report.matches[0];

      expect(firstMatch?.left[0]?.original?.orderId).toBe("ord_pay_1");
      expect(firstMatch?.right[0]?.original?.line).toBe(1);
    });

    it("survives a JSON round trip", () => {
      expect(JSON.parse(JSON.stringify(report))).toEqual(report);
    });
  });

  it("counts the unexplained amount per currency, using absolute values", () => {
    const refund = txn({ id: "ref_1", amount: -500, currency: "USD", date: "2026-12-01" });
    const report = reconciler.run([refund], []);

    expect(report.summary.unexplained).toEqual({ USD: 500 });
  });

  it("returns an empty report for empty input", () => {
    expect(reconciler.run([], [])).toEqual({
      matches: [],
      breaks: [],
      rejections: [],
      summary: {
        matches: 0,
        breaks: 0,
        breaksByType: {
          missing_external: 0,
          missing_internal: 0,
          amount_mismatch: 0,
          duplicate: 0,
          ambiguous: 0,
          pending_settlement: 0,
        },
        unexplained: {},
      },
    });
  });

  it("finds duplicates by field combination when configured", () => {
    const configured = new Reconciler({
      rules: [new ReferenceRule()],
      duplicates: { fields: [DuplicateField.Amount, DuplicateField.Date] },
    });
    const report = configured.run(
      [
        payment("pay_1", 100, "2026-12-01"),
        payment("pay_2", 100, "2026-12-01"),
      ],
      [],
    );

    expect(report.summary.breaksByType.duplicate).toBe(1);
  });

  it("is stateless: the same input gives the same report", () => {
    expect(reconciler.run(payments, statement)).toEqual(
      reconciler.run(payments, statement),
    );
  });

  it("does not mutate the input", () => {
    const snapshot = structuredClone([payments, statement]);

    reconciler.run(payments, statement);

    expect([payments, statement]).toEqual(snapshot);
  });

  it("validates the input before reconciling", () => {
    const invalid = payment("pay_x", 10.5, "2026-12-01");

    expect(() => reconciler.run([invalid], statement)).toThrow(ConfereError);
  });

  describe("rules as plain objects", () => {
    it("runs any object with a name and a match method, e.g. from another copy of confere", () => {
      const passThrough = {
        name: "pass-through",
        match: <L, R>(left: readonly Txn<L>[], right: readonly Txn<R>[]) => new RuleOutcome<L, R>("pass-through").result(left, right),
      };

      expect(new Reconciler({ rules: [passThrough, new ReferenceRule()] }).run(payments, statement).summary.matches).toBeGreaterThan(0);
    });
  });

  describe("same object on both sides", () => {
    it("is caught as a shared source, not as a broken rule", () => {
      expect(() => new Reconciler({ rules: [new ReferenceRule()] }).run(payments, payments)).toThrow(
        expect.objectContaining({ code: ErrorCode.SharedSource }),
      );
    });
  });

  describe("rule contract", () => {
    it.each([
      ["loses transactions", new LossyRule(), "lossy"],
      ["returns a transaction twice", new EchoTwiceRule(), "echo-twice"],
      [
        "returns a transaction it did not receive",
        new InventingRule(),
        "inventing",
      ],
      ["returns nothing", { name: "nothing", match: () => undefined }, "nothing"],
      ["returns no breaks", { name: "no-breaks", match: (left: readonly Txn[], right: readonly Txn[]) => ({ matches: [], left, right }) }, "no-breaks"],
      ["returns a match without sides", { name: "sideless", match: (left: readonly Txn[], right: readonly Txn[]) => ({ matches: [{}], breaks: [], left, right }) }, "sideless"],
      ["passes transactions on to the other side", { name: "swap", match: (left: readonly Txn[], right: readonly Txn[]) => ({ matches: [], breaks: [], rejections: [], left: right, right: left }) }, "swap"],
    ])("throws CONFERE_RULE_CONTRACT when a rule %s", (_case, rule, name) => {
      const broken = new Reconciler({ rules: [new ReferenceRule(), rule as unknown as ReferenceRule] });

      expect(() => broken.run(payments, statement)).toThrow(
        expect.objectContaining({
          code: ErrorCode.RuleContract,
          message: expect.stringContaining(`rule "${name}"`),
        }),
      );
    });
  });
});
