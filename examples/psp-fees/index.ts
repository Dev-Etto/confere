import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BreakType, explain, FeeRule, fromRecords, Reconciler, ReferenceRule, toMinor, toTable } from "confere";
import { fromCsv } from "confere/csv";

interface Sale {
  readonly pedido: string;
  readonly cobranca: string;
  readonly valor: number;
  readonly data: string;
}

const CURRENCY = "BRL";
const PSP_FEE_PERCENT = 3.99;
const PSP_FEE_FIXED = 39;
const PAYOUT_DAYS = 2;
const EXPECTED_FEES = 1475;

const read = (file: string): Buffer => readFileSync(new URL(file, import.meta.url));

const sales = fromRecords<Sale>(
  JSON.parse(read("vendas.json").toString("utf8")),
  { id: "pedido", amount: "valor", date: "data", reference: "cobranca" },
  { source: "ledger", currency: CURRENCY },
);

const payouts = fromCsv<"id" | "charge" | "gross" | "fee" | "net" | "available_on">(
  read("repasses.csv"),
  {
    id: "id",
    amount: (row) => toMinor(row.net, CURRENCY, { locale: "en-US" }),
    date: "available_on",
    reference: "charge",
  },
  { source: "psp", currency: CURRENCY },
);

const fees = new FeeRule({
  percent: PSP_FEE_PERCENT,
  fixed: PSP_FEE_FIXED,
  sameReference: true,
  toleranceDays: PAYOUT_DAYS,
});

const reconciler = new Reconciler({ rules: [fees, new ReferenceRule()] });
const report = reconciler.run(sales, payouts);

const totalFees = report.matches.reduce((total, match) => total + (match.explainedDifference?.amount ?? 0), 0);

console.log(toTable(report));
console.log();
console.log(explain(report, "ped-101")?.text);
console.log(explain(report, "ped-103")?.text);

assert.equal(report.summary.matches, 2);
assert.equal(totalFees, EXPECTED_FEES);
assert.equal(report.summary.breaksByType[BreakType.AmountMismatch], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingExternal], 1);
