import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { ExitCode, run } from "confere/cli";
import { VERSION, type Report } from "confere";

const FIXTURES = fileURLToPath(new URL("../../test/fixtures/cli/", import.meta.url));

const cli = async (args: readonly string[], cwd = FIXTURES) => {
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(args, { cwd, stdout: (text) => out.push(text), stderr: (text) => err.push(text) });
  return { code, stdout: out.join("\n"), stderr: err.join("\n") };
};

const reportOf = (stdout: string): Report => JSON.parse(stdout) as Report;

describe("confere CLI", () => {
  it("writes the help and the argument errors in the language of --lang, else of --locale", async () => {
    expect((await cli(["--help", "--lang", "pt-BR"])).stdout).toContain("Uso:");
    expect((await cli(["--help", "--lang=es"])).stdout).toContain("Uso:");
    expect((await cli(["a.csv", "b.csv", "--locale", "es-MX", "--bogus"])).stderr).toContain("opción desconocida --bogus");
  });

  it("reads slash dates month first for en-US in any case, and names JSON transactions after the configured source", async () => {
    const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
    writeFileSync(join(dir, "us.csv"), "id,amount,date\na,10.00,02/03/2026\n");
    writeFileSync(join(dir, "iso.json"), JSON.stringify([{ id: "b", source: "mine", amount: 1000, currency: "USD", date: "2026-02-03" }]));
    writeFileSync(join(dir, "confere.config.mjs"), 'export default { external: { source: "bank" } };\n');

    try {
      const { code, stdout } = await cli(["us.csv", "iso.json", "--currency", "USD", "--locale", "en-us", "-f", "json"], dir);

      expect(code).toBe(ExitCode.Ok);
      expect(reportOf(stdout).matches[0]?.right[0]?.source).toBe("bank");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("prints the help and the version", async () => {
    expect((await cli(["--help"])).stdout).toContain("Usage:");
    expect(await cli(["-v"])).toEqual({ code: ExitCode.Ok, stdout: VERSION, stderr: "" });
  });

  it("reconciles with a Brazilian CSV and exits 0 without breaks; a preset reads it as pt-BR and BRL", async () => {
    const { code, stdout } = await cli(["ledger.json", "bank-br.csv", "--preset", "pix"]);

    expect(code).toBe(ExitCode.Ok);
    expect(stdout).toContain("2 matched · 0 breaks");
  });

  it("writes the messages in the language of --lang, whatever the files' locale", async () => {
    const { stdout } = await cli(["ledger.json", "bank-br.csv", "--preset", "pix", "--lang", "pt-BR"]);

    expect(stdout).toContain("2 conciliadas · 0 divergências");
  });

  it("reads the internal file in its own format with a Brazilian preset, and amounts in minor units", async () => {
    const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
    writeFileSync(join(dir, "ledger.csv"), "id,amount,date,txid\np1,10000,2026-12-01,E1\n");
    writeFileSync(join(dir, "bank.csv"), "Data;Valor;Referência\n01/12/2026;100,00;E1\n");
    writeFileSync(join(dir, "confere.config.mjs"), 'export default { internal: { units: "minor" } };\n');

    try {
      expect((await cli(["ledger.csv", "bank.csv", "--preset", "pix"], dir)).code).toBe(ExitCode.Ok);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("names the file of a reading error, and rejects a non-integer amount in minor units", async () => {
    const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
    writeFileSync(join(dir, "ledger.csv"), "id,amount,date\np1,100.00,2026-12-01\n");
    writeFileSync(join(dir, "bank.json"), "\uFEFF[]");
    writeFileSync(join(dir, "confere.config.mjs"), 'export default { currency: "BRL", internal: { units: "minor" } };\n');

    try {
      const { code, stderr } = await cli(["ledger.csv", "bank.json"], dir);
      expect(code).toBe(ExitCode.Error);
      expect(stderr).toContain("confere: ledger.csv: line 2: ");
      expect(stderr).toContain('amount "100.00" is not an integer in minor units');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("exits 0 when the only breaks are still within their settlement term", async () => {
    const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
    writeFileSync(join(dir, "ledger.json"), '[{ "id": "b1", "amount": 1000, "currency": "BRL", "date": "2026-12-04", "reference": "1" }]');
    writeFileSync(join(dir, "bank.json"), "[]");

    try {
      const { code, stdout } = await cli(["ledger.json", "bank.json", "--preset", "boleto", "--as-of", "2026-12-04", "-f", "json"], dir);
      expect(reportOf(stdout).summary.breaksByType.pending_settlement).toBe(1);
      expect(code).toBe(ExitCode.Ok);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("exits 1 when there are breaks, and renders the chosen format", async () => {
    const { code, stdout } = await cli(["ledger.json", "bank-br-breaks.csv", "--currency", "BRL", "--locale", "pt-BR", "--format", "md"]);

    expect(code).toBe(ExitCode.Breaks);
    expect(stdout).toContain("## Conciliação");
    expect(stdout).toMatch(/R\$\s250,50/);
  });

  it("writes the labels in the language of --lang, and the amounts in the --locale", async () => {
    const { stdout } = await cli(["ledger.json", "bank-br-breaks.csv", "--currency", "BRL", "--locale", "pt-BR", "--lang", "en"]);

    expect(stdout).toMatch(/^\d+ matched · \d+ breaks? · unexplained: R\$\s[\d.]+,\d{2}/);
    expect(stdout).toContain("Reason");
  });

  it("reads OFX files and prints JSON", async () => {
    const { code, stdout } = await cli(["ledger.json", "bank.ofx", "--format", "json"]);
    const report = reportOf(stdout);

    expect(code).toBe(ExitCode.Ok);
    expect(report.summary.matches).toBe(2);
    expect(report.matches[0]?.right[0]?.source).toBe("bank");
  });

  it("names each source after its file", async () => {
    const { stdout } = await cli(["ledger.json", "bank-br-breaks.csv", "--currency", "BRL", "--locale", "pt-BR", "-f", "json"]);
    const sources = reportOf(stdout).breaks.flatMap((item) => [...item.left, ...item.right]).map((txn) => txn.source);

    expect(new Set(sources)).toEqual(new Set(["ledger", "bank-br-breaks"]));
  });

  it("uses the line number as the id of a CSV without an id column", async () => {
    const { stdout } = await cli(["ledger.json", "bank-br-breaks.csv", "--currency", "BRL", "--locale", "pt-BR", "-f", "json"]);
    const ids = reportOf(stdout).breaks.flatMap((item) => item.right).map((txn) => txn.id);

    expect(ids).toEqual(["2"]);
  });

  it("reads month-first slash dates in en-US", async () => {
    const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
    writeFileSync(join(dir, "a.csv"), "id,amount,date\n1,1.00,12/31/2026\n");
    writeFileSync(join(dir, "b.csv"), "id,amount,date\n1,1.00,2026-12-31\n");

    try {
      expect((await cli(["a.csv", "b.csv", "--currency", "USD", "--locale", "en-US"], dir)).code).toBe(ExitCode.Ok);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("takes columns, sources and the format from a config file, with flags on top", async () => {
    const md = await cli(["custom-columns.csv", "bank-br-breaks.csv", "--config", "custom.config.mjs"]);
    const json = await cli(["custom-columns.csv", "bank-br-breaks.csv", "--config", "custom.config.mjs", "-f", "json"]);

    expect(md.stdout).toContain("## Conciliação");
    expect(reportOf(json.stdout).matches[0]?.left[0]).toMatchObject({ id: "A-1", source: "orders" });
  });

  it("runs the boleto preset with a settlement term up to the latest date", async () => {
    const { code, stdout } = await cli(["ledger.json", "bank.ofx", "--preset", "boleto", "-f", "json"]);

    expect(code).toBe(ExitCode.Ok);
    expect(reportOf(stdout).matches.map((match) => match.rule)).toEqual(["boleto", "boleto"]);
  });

  it("marks what is still within the settlement term as pending", async () => {
    const args = ["ledger.json", "bank-br-breaks.csv", "--preset", "boleto", "--as-of", "2026-12-02", "-f", "json"];
    const { code, stdout } = await cli(args);

    expect(code).toBe(ExitCode.Breaks);
    expect(reportOf(stdout).summary.breaksByType.pending_settlement).toBe(1);
  });

  it("reads a currency column and a counterparty", async () => {
    const { stdout } = await cli(["usd.csv", "empty.json", "-f", "json"]);

    expect(reportOf(stdout).breaks[0]?.left[0]).toMatchObject({ amount: 1000, currency: "USD", counterparty: "Ana" });
  });

  it("uses the rules of the config file", async () => {
    const { stdout } = await cli(["ledger.json", "bank.ofx", "--config", "rules.config.mjs"]);

    expect(reportOf(stdout).matches.map((match) => match.rule)).toEqual(["reference", "reference"]);
  });

  it.each([
    ["the internal file when the external one is empty", ["ledger.json", "empty.json"], 2],
    ["today when both are empty", ["empty.json", "empty.json"], 0],
  ])("takes asOf from %s", async (_name, files, breaks) => {
    const { stdout } = await cli([...files, "--preset", "pix", "-f", "json"]);

    expect(reportOf(stdout).summary.breaks).toBe(breaks);
  });

  it("accepts --as-of and --tolerance", async () => {
    const { code } = await cli(["ledger.json", "bank.ofx", "--preset", "pix", "--as-of", "2026-12-31", "--tolerance", "1"]);

    expect(code).toBe(ExitCode.Ok);
  });

  describe("errors exit 2 with a message", () => {
    it.each([
      [["ledger.csv"], "expected two files"],
      [["ledger.csv", "bank.ofx", "--format", "xml"], "--format must be"],
      [["ledger.csv", "bank.ofx", "--preset", "card"], "--preset must be"],
      [["ledger.csv", "bank.ofx", "--tolerance", "1.5"], "--tolerance must be"],
      [["ledger.csv", "bank.ofx", "--nope"], "unknown option --nope."],
      [["ledger.csv", "bank.ofx", "--tolerance"], "--tolerance needs a value"],
      [["ledger.csv", "bank.ofx", "--lang", "fr"], 'locale must be "en", "pt-BR", or "es"'],
      [["notes.txt", "bank.ofx"], 'use a .csv, .ofx or .json file'],
      [["not-array.json", "bank.ofx"], "must hold a JSON array"],
      [["ledger.csv", "bank.ofx"], "no currency column"],
      [["ledger.json", "bank-br.csv", "--currency", "BRL"], "needs a locale"],
      [["custom-columns.csv", "bank.ofx", "--currency", "BRL"], "no amount column"],
      [["ledger.csv", "bank.ofx", "--config", "missing-column.config.mjs"], 'columns.reference is "txid"'],
      [["ledger.csv", "bank.ofx", "--config", "broken.config.mjs"], "cannot load"],
      [["ledger.csv", "missing.csv", "--currency", "BRL"], "ENOENT"],
    ])("%j", async (args, message) => {
      const { code, stderr } = await cli(args);

      expect(code).toBe(ExitCode.Error);
      expect(stderr).toMatch(/^confere: /);
      expect(stderr).toContain(message);
    });

    it("reports a thrown value that is not an Error", async () => {
      const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
      writeFileSync(join(dir, "confere.config.mjs"), 'throw "boom";\n');

      try {
        expect((await cli(["a.csv", "b.csv"], dir)).stderr).toContain("cannot load");
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });

  describe("init", () => {
    it("writes a commented confere.config.ts, and does not overwrite it without --force", async () => {
      const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));

      try {
        expect((await cli(["init"], dir)).code).toBe(ExitCode.Ok);
        expect(readFileSync(join(dir, "confere.config.ts"), "utf8")).toContain("satisfies ConfereConfig");
        expect((await cli(["init"], dir)).stderr).toContain("already exists");
        expect((await cli(["init", "--force"], dir)).code).toBe(ExitCode.Ok);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("finds confere.config files in the working directory", async () => {
      const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
      writeFileSync(join(dir, "confere.config.mjs"), 'export default { currency: "BRL", format: "csv" };\n');
      writeFileSync(join(dir, "a.csv"), "id,amount,date\n1,1.00,2026-12-01\n");
      writeFileSync(join(dir, "b.csv"), "id,amount,date\n1,1.00,2026-12-01\n");

      try {
        const { stdout } = await cli(["a.csv", "b.csv"], dir);
        expect(stdout).toMatch(/^type,source,id/);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });

    it("treats a config without a default export as empty", async () => {
      const dir = mkdtempSync(join(tmpdir(), "confere-cli-"));
      writeFileSync(join(dir, "confere.config.mjs"), "export const unused = 1;\n");
      writeFileSync(join(dir, "a.json"), "[]");

      try {
        expect((await cli(["a.json", "a.json"], dir)).code).toBe(ExitCode.Ok);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    });
  });
});
