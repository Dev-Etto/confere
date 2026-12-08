import { BreakType, confere } from "confere";
import { confereMatchers, createBuilders, ledger, resetIds, statement, txn } from "confere/testing";

const failureOf = (assertion: () => void): string => {
  try {
    assertion();
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error("expected the assertion to fail");
};

describe("builders", () => {
  beforeEach(resetIds);

  it("builds a transaction with sensible defaults and an id counted per source", () => {
    expect(txn()).toEqual({ id: "ledger_1", source: "ledger", amount: 1000, currency: "BRL", date: "2026-01-01" });
    expect(txn({ amount: 2500 }).id).toBe("ledger_2");
    expect(txn({ source: "bank" }).id).toBe("bank_1");
  });

  it("keeps the given fields and ignores undefined ones", () => {
    const built = txn({ id: "pay_1", reference: undefined, counterparty: "Ana", original: { line: 1 } });

    expect(built).toEqual({
      id: "pay_1",
      source: "ledger",
      amount: 1000,
      currency: "BRL",
      date: "2026-01-01",
      counterparty: "Ana",
      original: { line: 1 },
    });
    expect(built).not.toHaveProperty("reference");
  });

  it("does not count a given id", () => {
    txn({ id: "pay_1" });

    expect(txn().id).toBe("ledger_1");
  });

  it("builds the ledger and the statement from amounts or fields, with shared defaults", () => {
    expect(ledger([500, { amount: 700, reference: "E2" }], { date: "2026-12-01" })).toEqual([
      { id: "ledger_1", source: "ledger", amount: 500, currency: "BRL", date: "2026-12-01" },
      { id: "ledger_2", source: "ledger", amount: 700, currency: "BRL", date: "2026-12-01", reference: "E2" },
    ]);
    expect(statement([{ id: "stmt_1" }, 990])).toEqual([
      { id: "stmt_1", source: "bank", amount: 1000, currency: "BRL", date: "2026-01-01" },
      { id: "bank_1", source: "bank", amount: 990, currency: "BRL", date: "2026-01-01" },
    ]);
  });

  it("lets the defaults of a list change its source", () => {
    expect(statement([1], { source: "psp" })[0]?.id).toBe("psp_1");
  });

  it("starts the ids over after resetIds", () => {
    ledger([1, 2]);
    resetIds();

    expect(ledger([1])[0]?.id).toBe("ledger_1");
  });

  it("creates builders with their own counters and base fields", () => {
    const usd = createBuilders({ currency: "USD", date: undefined });

    expect(usd.ledger([1])[0]).toEqual({
      id: "ledger_1",
      source: "ledger",
      amount: 1,
      currency: "USD",
      date: "2026-01-01",
    });
    expect(usd.txn({ currency: "EUR" }).currency).toBe("EUR");
    expect(usd.statement([1])[0]?.id).toBe("bank_1");
    expect(txn().id).toBe("ledger_1");
  });
});

describe("matchers", () => {
  const { ledger: left, statement: right } = createBuilders();
  const report = confere(left([1000, { amount: 2500, id: "pay_2" }]), right([1000]));
  const clean = confere(left([300]), right([300]));

  describe("toHaveNoBreaks", () => {
    it("passes when every transaction matched", () => {
      expect(clean).toHaveNoBreaks();
      expect(report).not.toHaveNoBreaks();
    });

    it("shows the breaks as a table", () => {
      expect(failureOf(() => expect(report).toHaveNoBreaks())).toBe(
        [
          "expected the report to have no breaks, but it has 1:",
          "",
          "1 matched · 1 break · unexplained: R$25.00",
          "",
          "Type              Source  ID     Date         Amount  Reason",
          "────────────────  ──────  ─────  ──────────  ───────  ───────────────────────────────────────────────────────────",
          "missing_external  ledger  pay_2  2026-01-01  R$25.00  no rule found this transaction on the external (right) side",
        ].join("\n"),
      );
      expect(failureOf(() => expect(clean).not.toHaveNoBreaks())).toMatch(
        /^expected the report to have breaks, but it has none:\n\n1 matched · 0 breaks/,
      );
    });
  });

  describe("toHaveBreak", () => {
    it("passes for a break of the type, with or without the transaction", () => {
      expect(report).toHaveBreak(BreakType.MissingExternal);
      expect(report).toHaveBreak(BreakType.MissingExternal, "pay_2");
      expect(report).toHaveBreak(BreakType.MissingExternal, { source: "ledger", id: "pay_2" });
      expect(report).not.toHaveBreak(BreakType.MissingInternal);
      expect(report).not.toHaveBreak(BreakType.MissingExternal, { source: "bank", id: "pay_2" });
      expect(report).not.toHaveBreak(BreakType.AmountMismatch, "pay_2");
    });

    it("explains the transaction when it is not in that break", () => {
      expect(failureOf(() => expect(report).toHaveBreak(BreakType.Duplicate, "ledger_1"))).toBe(
        [
          "expected ledger_1 to be in a break of type duplicate, but it is not:",
          "",
          "✓ ledger_1 (ledger · R$10.00 · 2026-01-01) matched",
          "  → amount-date matched it with bank_1 (bank): same amount and currency, 0 day(s) apart (window ±0 days)",
        ].join("\n"),
      );
      expect(failureOf(() => expect(report).not.toHaveBreak(BreakType.MissingExternal, "pay_2"))).toMatch(
        /^expected pay_2 not to be in a break of type missing_external, but it is:\n\n✗ pay_2/,
      );
    });

    it("says when the transaction is not in the report", () => {
      expect(failureOf(() => expect(report).toHaveBreak(BreakType.MissingExternal, { source: "bank", id: "x" }))).toBe(
        "expected x (bank) to be in a break of type missing_external, but it is not:\n\nx (bank) is not in the report.",
      );
    });

    it("shows the breaks as a table without a transaction", () => {
      expect(failureOf(() => expect(report).toHaveBreak(BreakType.Ambiguous))).toMatch(
        /^expected the report to have a break of type ambiguous, but it has none:\n\n1 matched · 1 break/,
      );
      expect(failureOf(() => expect(report).not.toHaveBreak(BreakType.MissingExternal))).toMatch(
        /^expected the report not to have a break of type missing_external, but it has:\n\n1 matched/,
      );
    });
  });

  describe("toHaveMatched", () => {
    it("passes when the transaction matched, with the counterpart when given", () => {
      expect(report).toHaveMatched("ledger_1");
      expect(report).toHaveMatched("bank_1", "ledger_1");
      expect(report).toHaveMatched({ source: "ledger", id: "ledger_1" }, { source: "bank", id: "bank_1" });
      expect(report).not.toHaveMatched("pay_2");
      expect(report).not.toHaveMatched("ledger_1", "pay_2");
    });

    it("explains the transaction on failure", () => {
      expect(failureOf(() => expect(report).toHaveMatched("pay_2", "bank_1"))).toMatch(
        /^expected pay_2 to have matched with bank_1, but it did not:\n\n✗ pay_2 \(ledger · R\$25\.00 · 2026-01-01\) did not match/,
      );
      expect(failureOf(() => expect(report).not.toHaveMatched("ledger_1"))).toMatch(
        /^expected ledger_1 not to have matched, but it did:\n\n✓ ledger_1/,
      );
    });

    it("explains an id found in two sources once per source", () => {
      const twice = confere([txn({ id: "a", amount: 1 })], [txn({ id: "a", source: "bank", amount: 2 })]);

      expect(failureOf(() => expect(twice).toHaveMatched("a")).split("\n\n")).toEqual([
        "expected a to have matched, but it did not:",
        expect.stringMatching(/^✗ a \(ledger/),
        expect.stringMatching(/^✗ a \(bank/),
      ]);
    });
  });

  it.each([
    [null, "null"],
    [[], "an array"],
    ["report", "string"],
    [{ matches: [], breaks: [], rejections: [] }, "object"],
  ])("throws a TypeError for %p", (received, kind) => {
    expect(() => confereMatchers.toHaveNoBreaks(received)).toThrow(
      new TypeError(`toHaveNoBreaks: expected a Report returned by confere() or Reconciler.run, got ${kind}.`),
    );
  });
});
