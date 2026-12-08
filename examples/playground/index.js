import assert from "node:assert/strict";
import { confere, explain, toTable } from "confere";

const payments = [
  { id: "pay_1", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "pay_2", source: "ledger", amount: 25050, currency: "BRL", date: "2026-12-02", reference: "E2" },
  { id: "pay_123", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-03", reference: "E123" },
];

const bankStatement = [
  { id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "stmt_2", source: "bank", amount: 25000, currency: "BRL", date: "2026-12-02", reference: "E2" },
  { id: "stmt_88", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-06" },
];

const report = confere(payments, bankStatement, { toleranceDays: 2 });

console.log(toTable(report));
console.log();
console.log(explain(report, "pay_123")?.text);

assert.equal(report.summary.matches, 1);
