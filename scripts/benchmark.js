import { cpus, totalmem } from "node:os";
import { performance } from "node:perf_hooks";
import { defaultRules, explain, Reconciler, ReconcilerEvent, toTable } from "../dist/esm/index.js";

const SIZES = process.argv.slice(2).map(Number).filter(Number.isSafeInteger);
const DEFAULT_SIZES = [10_000, 100_000, 1_000_000];
const TOLERANCE_DAYS = 1;
const DAYS_IN_RANGE = 28;
const MAX_AMOUNT_CENTS = 500_000;
const SEED = 2026;
const MS_DECIMALS = 0;
const BYTES_PER_GIB = 1024 ** 3;

const SHARE = { byReference: 0.7, byAmountAndDate: 0.2, amountMismatch: 0.05 };

/** Mulberry32: a small seeded generator, so every run uses the same data. */
function random(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const dateOf = (day) => `2026-11-${String(1 + (day % DAYS_IN_RANGE)).padStart(2, "0")}`;

/** Bank lines for a ledger transaction: same reference, same amount a day later, another amount, or none. */
function bankLineOf(txn, index, roll) {
  const line = { id: `stmt_${index}`, source: "bank", currency: "BRL", amount: txn.amount, date: txn.date };
  if (roll < SHARE.byReference) {
    return { ...line, reference: txn.reference };
  }

  if (roll < SHARE.byReference + SHARE.byAmountAndDate) {
    return { ...line, date: dateOf(index + 1) };
  }

  if (roll < SHARE.byReference + SHARE.byAmountAndDate + SHARE.amountMismatch) {
    return { ...line, reference: txn.reference, amount: txn.amount - 1 };
  }

  return undefined;
}

function generate(size) {
  const next = random(SEED + size);
  const ledger = Array.from({ length: size }, (_, index) => ({
    id: `pay_${index}`,
    source: "ledger",
    amount: 1 + Math.floor(next() * MAX_AMOUNT_CENTS),
    currency: "BRL",
    date: dateOf(index),
    reference: `E${index}`,
  }));
  const bank = ledger.map((txn, index) => bankLineOf(txn, index, next())).filter((line) => line !== undefined);

  return { ledger, bank };
}

function timed(task) {
  const start = performance.now();
  const result = task();
  return { result, ms: performance.now() - start };
}

function run(size) {
  const { ledger, bank } = generate(size);
  const reconciler = new Reconciler({ rules: defaultRules({ toleranceDays: TOLERANCE_DAYS }) });
  const stages = [];
  let last = performance.now();
  reconciler.on(ReconcilerEvent.Progress, (progress) => {
    const now = performance.now();
    stages.push([progress.rule ?? progress.stage, now - last]);
    last = now;
  });

  last = performance.now();
  const { result: report, ms: total } = timed(() => reconciler.run(ledger, bank));
  const { ms: explainMs } = timed(() => ledger.slice(0, 1000).forEach((txn) => explain(report, txn)));
  const { ms: tableMs } = timed(() => toTable(report));

  return { size, sides: ledger.length + bank.length, total, stages, explainMs, tableMs, summary: report.summary };
}

const format = (ms) => `${ms.toFixed(MS_DECIMALS)} ms`;

console.log(`Node.js ${process.version} · ${cpus()[0]?.model ?? "unknown CPU"} · ${cpus().length} cores · ${(totalmem() / BYTES_PER_GIB).toFixed(0)} GB`);
console.log("");
console.log("| Ledger | Bank | Total | " + "Stages | explain() ×1000 | toTable |");
console.log("| ---: | ---: | ---: | --- | ---: | ---: |");

for (const size of SIZES.length > 0 ? SIZES : DEFAULT_SIZES) {
  const result = run(size);
  const stages = result.stages.map(([name, ms]) => `${name} ${format(ms)}`).join(" · ");
  const bankSize = result.sides - result.size;
  console.log(
    `| ${result.size.toLocaleString("en-US")} | ${bankSize.toLocaleString("en-US")} | ${format(result.total)} | ${stages} | ${format(result.explainMs)} | ${format(result.tableMs)} |`,
  );
}
