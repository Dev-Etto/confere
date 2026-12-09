import { BreakType } from "confere";
import type { Report, Txn } from "confere";

interface LedgerRow {
  orderId: string;
  tags: string[];
}

interface BankRow {
  line: number;
}

const sale: Txn<LedgerRow> = {
  id: "pay_1",
  source: "ledger",
  amount: 10000,
  currency: "BRL",
  date: "2026-12-03",
  reference: "E123",
  counterparty: "Maria",
  original: { orderId: "ord_1", tags: ["pix"] },
};

const credit: Txn<BankRow> = {
  id: "stmt_1",
  source: "bank",
  amount: 9601,
  currency: "BRL",
  date: "2026-12-04",
  original: { line: 1 },
};

const lost: Txn<LedgerRow> = {
  id: "pay_2",
  source: "ledger",
  amount: 2599,
  currency: "USD",
  date: "2026-12-05",
};

const report: Report<LedgerRow, BankRow> = {
  matches: [
    {
      left: [sale],
      right: [credit],
      rule: "fee",
      reason: "amount minus 3.99% fee",
      explainedDifference: { amount: 399, reason: "fee" },
    },
  ],
  breaks: [
    {
      type: BreakType.MissingExternal,
      left: [lost],
      right: [],
      reason: "not found in the statement",
    },
  ],
  rejections: [
    {
      rule: "amount-date",
      txn: { source: "ledger", id: "pay_2" },
      reason: "no transaction with the same amount and currency on the other side",
    },
  ],
  summary: {
    matches: 1,
    breaks: 1,
    breaksByType: {
      missing_external: 1,
      missing_internal: 0,
      amount_mismatch: 0,
      duplicate: 0,
      ambiguous: 0,
      pending_settlement: 0,
    },
    unexplained: { USD: 2599 },
  },
};

describe("BreakType", () => {
  it("has the six break types as snake_case values", () => {
    expect(Object.values(BreakType)).toEqual([
      "missing_external",
      "missing_internal",
      "amount_mismatch",
      "duplicate",
      "ambiguous",
      "pending_settlement",
    ]);
  });
});

describe("Report", () => {
  it("survives a JSON round trip without losing information", () => {
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });
});
