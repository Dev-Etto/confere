import { BreakType, explain, fromRecords, Reconciler } from "confere";
import { presets, toMinor } from "confere/br";

interface PaymentRow {
  readonly id: string;
  readonly amount_cents: number;
  readonly paid_at: string;
  readonly txid: string | null;
}

interface StatementLine {
  readonly linha: number;
  readonly data: string;
  readonly valor: string;
  readonly txid?: string;
}

const payments: PaymentRow[] = [
  { id: "pay_1", amount_cents: 10_000, paid_at: "2026-11-18", txid: "E2E0001" },
  { id: "pay_2", amount_cents: 25_000, paid_at: "2026-11-19", txid: "E2E0002" },
  { id: "pay_3", amount_cents: 5_000, paid_at: "2026-11-17", txid: "E2E0003" },
  { id: "pay_5", amount_cents: 8_000, paid_at: "2026-11-18", txid: null },
  { id: "pay_6", amount_cents: 4_000, paid_at: "2026-11-18", txid: "E2E0006" },
];

const statement: StatementLine[] = [
  { linha: 1, data: "2026-11-19", valor: "R$ 99,01", txid: "e2e 0001" },
  { linha: 4, data: "2026-11-19", valor: "R$ 30,00" },
  { linha: 5, data: "2026-11-19", valor: "R$ 79,21" },
  { linha: 6, data: "2026-11-19", valor: "R$ 40,00", txid: "E2E0006" },
];

const internal = fromRecords(
  payments,
  { id: "id", amount: "amount_cents", date: "paid_at", reference: "txid" },
  { source: "ledger", currency: "BRL" },
);

const bank = fromRecords(
  statement,
  { id: (row) => `stmt_${row.linha}`, amount: (row) => toMinor(row.valor), date: "data", reference: "txid" },
  { source: "bank", currency: "BRL" },
);

describe("confere/br end to end: Pix with a PSP fee and a holiday", () => {
  const reconciler = new Reconciler(presets.pix({ fee: { percent: 0.99 }, settlementDays: 1, toleranceDays: 1 }));
  const report = reconciler.run(internal, bank, { asOf: "2026-11-20" });

  const pairs = report.matches.map((match) => [match.rule, match.left[0]?.id, match.right[0]?.id, match.explainedDifference?.amount]);
  const breaks = report.breaks.map((brk) => [brk.type, [...brk.left, ...brk.right][0]?.id, brk.expectedSettlement]);

  it("matches by id with the fee, by id without fee, and by amount with the fee", () => {
    expect(pairs).toEqual([
      ["fee", "pay_1", "stmt_1", 99],
      ["pix", "pay_6", "stmt_6", undefined],
      ["fee", "pay_5", "stmt_5", 79],
    ]);
  });

  it("keeps a payment across the holiday pending, and flags what is overdue or unknown", () => {
    expect(breaks).toEqual([
      [BreakType.MissingExternal, "pay_3", "2026-11-18"],
      [BreakType.PendingSettlement, "pay_2", "2026-11-23"],
      [BreakType.MissingInternal, "stmt_4", undefined],
    ]);
  });

  it("explains the pending payment with its expected date after the holiday and the weekend", () => {
    expect(explain(report, "pay_2")?.text).toBe(
      [
        "✗ pay_2 (ledger · R$250.00 · 2026-11-19) did not match",
        "  • fee: no transaction on the other side with the same reference and the amount after the fee",
        '  • pix: reference "E2E0002" not found on the other side',
        "  • amount-date: no transaction with the same amount and currency on the other side",
        "  • fee: no transaction on the other side with the amount after the fee",
        "  → pending_settlement: not on the external (right) side yet, but still within the settlement term: " +
          "expected by 2026-11-23 (D+1), after the reference date 2026-11-20",
      ].join("\n"),
    );
  });

  it("adds up: matched + unexplained is everything", () => {
    expect(report.summary).toMatchObject({ matches: 3, breaks: 3, unexplained: { BRL: 33_000 } });
  });
});
