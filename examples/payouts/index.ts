import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BreakType, calendars, explain, PayoutRule, Reconciler, toTable } from "confere";
import { toMinor } from "confere/br";
import { fromCsv } from "confere/csv";

const AS_OF = "2026-12-10";
const SETTLEMENT = { calendar: calendars.br(), days: 1 };
const PSP_FEE_PERCENT = 3.99;
const BANK_HEADER_LINES = 2;
const PSP_PAYOUT = "REPASSE PSP";

const read = (file: string): Buffer => readFileSync(new URL(file, import.meta.url));
const isoDate = (brazilianDate: string): string => brazilianDate.split("/").reverse().join("-");

const sales = fromCsv<"id" | "valor" | "data">(
  read("vendas.csv"),
  { id: "id", amount: (row) => toMinor(row.valor), date: (row) => isoDate(row.data) },
  { source: "psp", currency: "BRL" },
);

const statement = fromCsv<"Data" | "Historico" | "Documento" | "Valor">(
  read("extrato.csv"),
  { id: "Documento", amount: (row) => toMinor(row.Valor), date: (row) => isoDate(row.Data), counterparty: "Historico" },
  { source: "bank", currency: "BRL", skipLines: BANK_HEADER_LINES },
);

const payoutCredits = statement.filter((credit) => credit.counterparty?.startsWith(PSP_PAYOUT));

const payouts = new PayoutRule({ settlement: SETTLEMENT, fee: { percent: PSP_FEE_PERCENT } });
const reconciler = new Reconciler({ rules: [payouts], settlement: SETTLEMENT });
const report = reconciler.run(sales, payoutCredits, { asOf: AS_OF });

console.log(toTable(report));
console.log();
console.log(explain(report, "v-01")?.text);
console.log(explain(report, "v-06")?.text);
console.log(explain(report, "v-07")?.text);

assert.equal(report.summary.matches, 2);
assert.deepEqual(
  report.matches.map((match) => match.left.map((sale) => sale.id)),
  [["v-01", "v-02", "v-03"], ["v-04", "v-05"]],
);
assert.equal(report.summary.breaksByType[BreakType.MissingExternal], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingInternal], 1);
assert.equal(report.summary.breaksByType[BreakType.PendingSettlement], 1);
