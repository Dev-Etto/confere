import assert from "node:assert/strict";
import { AmountDateRule, BreakType, explain, ExplanationStatus, Reconciler, ReferenceRule, toTable, type Txn } from "confere";
import { CounterpartyRule } from "./counterparty-rule.ts";

const payments: Txn[] = [
  { id: "pag-1", source: "ledger", amount: -350000, currency: "BRL", date: "2026-12-05", counterparty: "Imobiliária Sol" },
  { id: "pag-2", source: "ledger", amount: -18990, currency: "BRL", date: "2026-12-10", counterparty: "Energia Luz S.A." },
  { id: "pag-3", source: "ledger", amount: -18990, currency: "BRL", date: "2026-12-10", counterparty: "Energia Luz S.A." },
  { id: "pag-4", source: "ledger", amount: -12000, currency: "BRL", date: "2026-12-12", counterparty: "Papelaria Central" },
];

const statement: Txn[] = [
  { id: "deb-1", source: "bank", amount: -350000, currency: "BRL", date: "2026-12-07", counterparty: "IMOBILIARIA SOL" },
  { id: "deb-2", source: "bank", amount: -18990, currency: "BRL", date: "2026-12-10", counterparty: "ENERGIA LUZ SA" },
  { id: "deb-3", source: "bank", amount: -18990, currency: "BRL", date: "2026-12-10", counterparty: "ENERGIA LUZ SA" },
  { id: "deb-4", source: "bank", amount: -12500, currency: "BRL", date: "2026-12-12", counterparty: "PAPELARIA CENTRAL" },
];

const reconciler = new Reconciler({
  rules: [new ReferenceRule(), new CounterpartyRule(), new AmountDateRule()],
});
const report = reconciler.run(payments, statement);

console.log(toTable(report));
console.log();
console.log(explain(report, "pag-1")?.text);
console.log(explain(report, "pag-4")?.text);

assert.equal(report.summary.matches, 1);
assert.equal(report.matches[0]?.rule, "counterparty");
assert.equal(explain(report, "pag-1")?.status, ExplanationStatus.Matched);
assert.equal(report.summary.breaksByType[BreakType.Ambiguous], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingExternal], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingInternal], 1);
