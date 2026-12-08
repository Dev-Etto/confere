import { AmountDateRule, BreakType, explain, ExplanationStatus, Reconciler, ReferenceRule, Side } from "confere";
import { ledger, statement, txn } from "confere/testing";

const reconciler = new Reconciler({
  rules: [new ReferenceRule(), new AmountDateRule({ toleranceDays: 2 })],
});

const report = reconciler.run(
  ledger([
    { id: "pay_1", amount: 5_000, date: "2026-12-01", reference: "E1" },
    { id: "pay_2", amount: 7_000, date: "2026-12-02" },
    { id: "pay_123", amount: 10_000, date: "2026-12-03", reference: "E123" },
    { id: "pay_4", amount: 2_000, date: "2026-12-04" },
    { id: "pay_5", amount: 9_000, date: "2026-12-05", reference: "E5" },
    { id: "pay_6", amount: 3_000, date: "2026-12-07", reference: "E6" },
  ]),
  statement([
    { id: "stmt_1", amount: 5_000, date: "2026-12-01", reference: "E1" },
    { id: "stmt_2", amount: 7_000, date: "2026-12-03" },
    { id: "stmt_88", amount: 10_000, date: "2026-12-06" },
    { id: "stmt_5", amount: 9_500, date: "2026-12-05", reference: "E5" },
    { id: "stmt_6", amount: 3_000, date: "2026-12-07" },
  ]),
);

describe("explain", () => {
  it("explains a match by the first rule, with no attempts", () => {
    const why = explain(report, "pay_1");

    expect(why).toMatchObject({
      status: ExplanationStatus.Matched,
      rule: "reference",
      side: Side.Left,
      counterparts: [{ source: "bank", id: "stmt_1" }],
      attempts: [],
    });
    expect(why?.text).toBe(
      [
        "✓ pay_1 (ledger · R$50.00 · 2026-12-01) matched",
        '  → reference matched it with stmt_1 (bank): same reference "E1" and same amount',
      ].join("\n"),
    );
  });

  it("explains a match by a later rule, with what the earlier rules tried", () => {
    const why = explain(report, "pay_6");

    expect(why).toMatchObject({ status: ExplanationStatus.Matched, rule: "amount-date" });
    expect(why?.text).toBe(
      [
        "✓ pay_6 (ledger · R$30.00 · 2026-12-07) matched",
        '  • reference: reference "E6" not found on the other side',
        "  → amount-date matched it with stmt_6 (bank): same amount and currency, 0 day(s) apart (window ±2 days)",
      ].join("\n"),
    );
  });

  it("explains a transaction from the right side", () => {
    const why = explain(report, "stmt_2");

    expect(why).toMatchObject({
      side: Side.Right,
      counterparts: [{ source: "ledger", id: "pay_2" }],
    });
    expect(why?.text.split("\n")[0]).toBe("✓ stmt_2 (bank · R$70.00 · 2026-12-03) matched");
  });

  it("explains a break with a near miss, rule by rule", () => {
    const why = explain(report, "pay_123");

    expect(why).toMatchObject({
      status: ExplanationStatus.Break,
      breakType: BreakType.MissingExternal,
      counterparts: [],
      attempts: [
        { rule: "reference", txn: { source: "ledger", id: "pay_123" } },
        { rule: "amount-date", candidate: { source: "bank", id: "stmt_88" } },
      ],
    });
    expect(why?.text).toBe(
      [
        "✗ pay_123 (ledger · R$100.00 · 2026-12-03) did not match",
        '  • reference: reference "E123" not found on the other side',
        "  • amount-date: near miss with stmt_88 (bank): same amount and currency on 2026-12-06, " +
          "but 1 day(s) outside the ±2 day window",
        "  → missing_external: no rule found this transaction on the external (right) side",
      ].join("\n"),
    );
  });

  it("explains a break with no candidate at all", () => {
    const why = explain(report, "pay_4");

    expect(why?.text).toBe(
      [
        "✗ pay_4 (ledger · R$20.00 · 2026-12-04) did not match",
        "  • amount-date: no transaction with the same amount and currency on the other side",
        "  → missing_external: no rule found this transaction on the external (right) side",
      ].join("\n"),
    );
  });

  it("names the other side of a break that pairs transactions", () => {
    const why = explain(report, { source: "bank", id: "stmt_5" });

    expect(why).toMatchObject({
      breakType: BreakType.AmountMismatch,
      side: Side.Right,
      counterparts: [{ source: "ledger", id: "pay_5" }],
    });
    expect(why?.text.split("\n").at(-1)).toBe(
      '  → amount_mismatch with pay_5 (ledger): same reference "E5", but amounts differ: 9000 vs 9500 BRL (minor units)',
    );
  });

  it("returns the transaction with its original record", () => {
    expect(explain(report, "pay_1")?.txn).toEqual(
      txn({ id: "pay_1", amount: 5_000, date: "2026-12-01", reference: "E1" }),
    );
  });

  it("returns undefined for a transaction that is not in the report", () => {
    expect(explain(report, "pay_404")).toBeUndefined();
    expect(explain(report, { source: "bank", id: "pay_1" })).toBeUndefined();
  });

  it("works on a report read back from JSON", () => {
    const parsed = JSON.parse(JSON.stringify(report)) as typeof report;

    expect(explain(parsed, "pay_123")).toEqual(explain(report, "pay_123"));
  });

  describe("when the same id exists in two sources", () => {
    const shared = reconciler.run(
      [txn({ id: "tx_1", amount: 1_000, date: "2026-12-01" })],
      [txn({ source: "bank", id: "tx_1", amount: 3_000, date: "2026-12-01" })],
    );

    it("throws a TypeError for the bare id", () => {
      expect(() => explain(shared, "tx_1")).toThrow(
        'explain: id "tx_1" exists in more than one place (sources: ledger, bank). Pass { source, id } instead.',
      );
    });

    it("finds each one by source and id", () => {
      expect(explain(shared, { source: "bank", id: "tx_1" })?.side).toBe(Side.Right);
    });
  });
});
