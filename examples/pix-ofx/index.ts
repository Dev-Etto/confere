import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BreakType, explain, ExplanationStatus, Reconciler, toTable } from "confere";
import { presets, toMinor } from "confere/br";
import { fromCsv } from "confere/csv";
import { fromOfx, type OfxTransaction } from "confere/ofx";

const AS_OF = "2026-12-03";
const TOLERANCE_DAYS = 1;
const END_TO_END_ID = /E\d{20}[A-Za-z0-9]{11}/;

const read = (file: string): Buffer => readFileSync(new URL(file, import.meta.url));
const isoDate = (brazilianDate: string): string => brazilianDate.split("/").reverse().join("-");

/** The bank writes the Pix end-to-end id in the memo, when it writes it at all. */
const endToEndId = (transaction: OfxTransaction): string | undefined =>
  END_TO_END_ID.exec(transaction.memo ?? "")?.[0];

const charges = fromCsv<"pedido" | "txid" | "cliente" | "valor" | "pago_em">(
  read("cobrancas.csv"),
  {
    id: "pedido",
    amount: (row) => toMinor(row.valor),
    date: (row) => isoDate(row.pago_em),
    reference: "txid",
    counterparty: "cliente",
  },
  { source: "ledger", currency: "BRL" },
);

const statement = fromOfx(read("extrato.ofx"), { source: "bank", reference: endToEndId });

const reconciler = new Reconciler(presets.pix({ toleranceDays: TOLERANCE_DAYS }));
const report = reconciler.run(charges, statement, { asOf: AS_OF });

console.log(toTable(report));
console.log();
console.log(explain(report, "pix-002")?.text);
console.log(explain(report, "pix-004")?.text);

assert.equal(report.summary.matches, 2);
assert.equal(report.summary.breaksByType[BreakType.AmountMismatch], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingExternal], 1);
assert.equal(report.summary.breaksByType[BreakType.MissingInternal], 1);
assert.equal(explain(report, "pix-002")?.status, ExplanationStatus.Matched);
