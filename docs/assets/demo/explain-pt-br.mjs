import { confere, explain } from "../../../dist/esm/index.js";

const payments = [
  { id: "pay_1", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "pay_123", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-03", reference: "E123" },
];
const bankStatement = [
  { id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "stmt_88", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-06" },
];

const report = confere(payments, bankStatement, { toleranceDays: 2, locale: "pt-BR" });
console.log(explain(report, "pay_1", { locale: "pt-BR" })?.text);
console.log("");
console.log(explain(report, "pay_123", { locale: "pt-BR" })?.text);
