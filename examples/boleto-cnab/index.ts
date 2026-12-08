import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BreakType, explain, formatMoney, Reconciler, toTable } from "confere";
import { fromCnab, parseCnab, presets, toMinor, type CnabRecord } from "confere/br";
import { fromCsv } from "confere/csv";

const AS_OF = "2026-12-03";
const INTEREST_PAID_LATE = 360;

/** Occurrence codes of Itaú's CNAB 400 manual that this file uses. */
const ITAU_OCCURRENCES: Readonly<Record<string, string>> = {
  "02": "entrada confirmada (registered, not paid yet)",
  "03": "entrada rejeitada (rejected by the bank)",
};

const read = (file: string): Buffer => readFileSync(new URL(file, import.meta.url));
const isoDate = (brazilianDate: string): string => brazilianDate.split("/").reverse().join("-");

const boletos = fromCsv<"nota" | "nosso_numero" | "sacado" | "valor" | "vencimento">(
  read("boletos.csv"),
  {
    id: "nota",
    amount: (row) => toMinor(row.valor),
    date: (row) => isoDate(row.vencimento),
    reference: "nosso_numero",
    counterparty: "sacado",
  },
  { source: "ledger", currency: "BRL" },
);

const retorno = read("retorno.ret");
const paid = fromCnab(retorno, { source: "bank" });
const notPaid = parseCnab(retorno).filter((record) => !record.settled);

const reconciler = new Reconciler(presets.boleto());
const report = reconciler.run(boletos, paid, { asOf: AS_OF });

const describe = (record: CnabRecord): string =>
  `${record.seuNumero}: ${ITAU_OCCURRENCES[record.occurrence] ?? record.occurrence} on ${record.occurrenceDate}`;

console.log(toTable(report));
console.log();
console.log(notPaid.map(describe).join("\n"));
console.log();
console.log(explain(report, "NF-2003")?.text);

const lateBoleto = paid.find((txn) => txn.reference === "00001003");
console.log(`interest paid on NF-2003: ${formatMoney(lateBoleto?.original?.interestAmount ?? 0, "BRL")}`);

assert.equal(report.summary.matches, 1);
assert.equal(report.summary.breaksByType[BreakType.AmountMismatch], 1);
assert.equal(report.summary.breaksByType[BreakType.PendingSettlement], 2);
assert.equal(lateBoleto?.original?.interestAmount, INTEREST_PAID_LATE);
assert.deepEqual(
  notPaid.map((record) => record.seuNumero),
  ["NF-2002", "NF-2004"],
);
