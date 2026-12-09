import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const TSC = join(ROOT, "node_modules", "typescript", "bin", "tsc");
const TYPE_ROOTS = join(ROOT, "node_modules", "@types");

const usage = (load) => `
${load}

const left = [{ id: "pay_1", source: "ledger", amount: toMinor("R$ 100,00"), currency: "BRL", date: "2026-12-01", reference: "E1" }];
const right = [{ id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: " e1 " }];
const report = confere(left, right, { normalizeReferences: true });

assert.equal(report.summary.matches, 1);
assert.equal(explain(report, "pay_1")?.status, "matched");
assert.equal(new Reconciler(presets.pix()).rules.length, 2);
const cnabLine = (fields) => fields.reduce((text, [at, value]) => text.slice(0, at - 1) + value + text.slice(at - 1 + value.length), " ".repeat(400));
const retorno = [cnabLine([[1, "02"], [77, "341"]]), cnabLine([[1, "1"], [63, "00001001"], [109, "06"], [254, "0000000015000"], [296, "021226"]])].join("\\r\\n");
assert.equal(parseCnab(retorno)[0].layout, "itau-400");
assert.equal(fromCnab(retorno, { source: "bank" })[0].amount, 15000);
assert.equal(fromCsv("id;valor\\n1;1,50", { id: "id", amount: (row) => toMinor(row.valor), date: () => "2026-12-01" }, { source: "bank", currency: "BRL" })[0].amount, 150);
assert.equal(parseOfx("<OFX><STMTRS><CURDEF>BRL<BANKTRANLIST></BANKTRANLIST></STMTRS></OFX>")[0].currency, "BRL");
assert.equal(confereMatchers.toHaveMatched(confere(ledger([1000]), statement([1000])), "ledger_1", "bank_1").pass, true);
`;

const PROJECTS = [
  {
    name: "esm",
    type: "module",
    build: "dist/",
    code: `${usage(`import assert from "node:assert/strict";
import { confere, explain, Reconciler } from "confere";
import { fromCnab, parseCnab, presets, toMinor } from "confere/br";
import { fromCsv } from "confere/csv";
import { parseOfx } from "confere/ofx";
import { confereMatchers, ledger, statement } from "confere/testing";`)}
assert.ok(import.meta.resolve("confere").includes(BUILD));
assert.ok(import.meta.resolve("confere/br").includes(BUILD));
assert.ok(import.meta.resolve("confere/csv").includes(BUILD));
assert.ok(import.meta.resolve("confere/ofx").includes(BUILD));
assert.ok(import.meta.resolve("confere/testing").includes(BUILD));
`,
  },
  {
    name: "cjs",
    type: "commonjs",
    build: "dist/",
    code: `${usage(`const assert = require("node:assert/strict");
const { confere, explain, Reconciler } = require("confere");
const { fromCnab, parseCnab, presets, toMinor } = require("confere/br");
const { fromCsv } = require("confere/csv");
const { parseOfx } = require("confere/ofx");
const { confereMatchers, ledger, statement } = require("confere/testing");`)}
assert.ok(require.resolve("confere").includes(BUILD));
assert.ok(require.resolve("confere/br").includes(BUILD));
assert.ok(require.resolve("confere/csv").includes(BUILD));
assert.ok(require.resolve("confere/ofx").includes(BUILD));
assert.ok(require.resolve("confere/testing").includes(BUILD));
`,
  },
];

const TYPED_USAGE = `import { confere, explain, type Report } from "confere";
import { cnabLayouts, presets, toMinor, type CnabLayout } from "confere/br";
import { parseCsv, type CsvRecord } from "confere/csv";
import { fromOfx, type OfxTransaction } from "confere/ofx";
import type { ConfereConfig } from "confere/cli";
import { txn, type ConfereMatchers } from "confere/testing";

const rows: CsvRecord<"id" | "valor">[] = parseCsv<"id" | "valor">("id,valor\\n1,2");
const ofx: OfxTransaction[] = fromOfx("", { source: "bank" }).map((txn) => txn.original as OfxTransaction);
const config: ConfereConfig = { preset: "pix", internal: { columns: { reference: "txid" } } };
const report: Report = confere([], [], { toleranceDays: 1 });
const amount: number = toMinor("R$ 1,00");
const text: string | undefined = explain(report, "pay_1")?.text;
const days: number | undefined = presets.boleto().settlement?.days;
const built: Report = confere([txn({ amount: 1000 })], []);
const matchers: ConfereMatchers<void> | undefined = undefined;
const layout: CnabLayout = { ...cnabLayouts.febraban240, name: "inter-240", banks: ["077"] };

export { amount, built, config, days, layout, matchers, ofx, rows, text };
`;

const TSCONFIG = {
  compilerOptions: {
    module: "NodeNext",
    moduleResolution: "NodeNext",
    strict: true,
    noEmit: true,
    skipLibCheck: false,
    typeRoots: [TYPE_ROOTS],
    types: ["node"],
  },
  files: ["typed.ts"],
};

/** Source maps, sources, tests and build info only help develop confere itself. */
const UNUSED_IN_PACKAGE = /\.map$|^src\/|\.test\.|tsbuildinfo|^dist\/acceptance\//;
const KILOBYTE = 1024;

const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: "utf8", stdio: "pipe" });
const writeJson = (path, value) => writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);

function check(project, tarball, workspace) {
  const dir = join(workspace, project.name);
  mkdirSync(dir);
  writeJson(join(dir, "package.json"), { name: `smoke-${project.name}`, private: true, type: project.type });
  run("npm", ["install", "--no-audit", "--no-fund", "--ignore-scripts", tarball], dir);

  writeFileSync(join(dir, "index.js"), project.code.replace(/BUILD/g, JSON.stringify(project.build)));
  run(process.execPath, ["index.js"], dir);
  writeFileSync(join(dir, "ledger.csv"), "id,amount,date\n1,1.00,2026-12-01\n");
  writeFileSync(join(dir, "bank.csv"), "id,amount,date\n1,1.00,2026-12-01\n");
  const cliOutput = run(join(dir, "node_modules", ".bin", "confere"), ["ledger.csv", "bank.csv", "--currency", "BRL"], dir);
  if (!cliOutput.startsWith("1 matched · 0 breaks")) {
    throw new Error(`unexpected CLI output: ${cliOutput}`);
  }

  writeFileSync(join(dir, "typed.ts"), TYPED_USAGE);
  writeJson(join(dir, "tsconfig.json"), TSCONFIG);
  run(process.execPath, [TSC, "-p", "tsconfig.json"], dir);

  console.log(`✓ ${project.name}: runs from ${project.build}, type-checks and runs the CLI`);
}

const workspace = mkdtempSync(join(tmpdir(), "confere-smoke-"));

try {
  const [packed] = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", workspace], ROOT));
  const tarball = join(workspace, packed.filename);
  const unused = packed.files.filter(({ path }) => UNUSED_IN_PACKAGE.test(path));
  if (unused.length > 0) {
    throw new Error(`the package ships files users never use: ${unused.map(({ path }) => path).join(", ")}`);
  }
  console.log(`✓ package: ${packed.entryCount} files, ${Math.round(packed.size / KILOBYTE)} kB packed`);

  for (const project of PROJECTS) {
    check(project, tarball, workspace);
  }
} finally {
  rmSync(workspace, { recursive: true, force: true });
}
