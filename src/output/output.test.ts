import { confere, toCSV, toMarkdown, toTable } from "confere";
import type { Txn } from "confere";

const txn = (source: string, id: string, amount: number, date: string, reference?: string, currency = "BRL"): Txn => ({
  id,
  source,
  amount,
  currency,
  date,
  ...(reference === undefined ? {} : { reference }),
});

const ledger = [
  txn("ledger", "pay_1", 10000, "2026-12-01", "E1"),
  txn("ledger", "pay_2", 25050, "2026-12-02", "E2"),
  txn("ledger", "=HYPERLINK(1)", 990, "2026-12-03", "E3|x"),
  txn("ledger", "pay_4", 123456, "2026-12-04", undefined, "USD"),
];

const bank = [
  txn("bank", "stmt_1", 10000, "2026-12-01", "E1"),
  txn("bank", "stmt_2", 25000, "2026-12-02", "E2"),
  txn("bank", 'stmt "9"|\nx', 5000, "2026-12-05"),
];

const report = confere(ledger, bank);
const clean = confere([txn("ledger", "pay_1", 100, "2026-12-01", "E1")], [txn("bank", "stmt_1", 100, "2026-12-01", "E1")]);

describe("toTable", () => {
  it("renders the summary and the breaks", () => {
    expect(toTable(report)).toMatchSnapshot();
  });

  it("formats amounts in the given locale", () => {
    expect(toTable(report, { locale: "pt-BR" })).toMatchSnapshot();
  });

  it("counts a single break in the singular", () => {
    expect(toTable(confere([txn("ledger", "pay_1", 100, "2026-12-01")], []))).toMatch(/^0 matched · 1 break · /);
  });

  it("says when there are no breaks", () => {
    expect(toTable(clean)).toBe("1 matched · 0 breaks · everything explained\n\nNo breaks: every transaction matched.");
  });
});

describe("toCSV", () => {
  it("renders one line per transaction of each break, guarding formulas and quoting", () => {
    expect(toCSV(report)).toMatchSnapshot();
  });

  it("uses the given delimiter and locale", () => {
    expect(toCSV(report, { locale: "pt-BR", delimiter: ";" })).toMatchSnapshot();
  });

  it("has only the header when there are no breaks", () => {
    expect(toCSV(clean)).toBe(
      "type,source,id,date,currency,amount,amount_minor,reference,counterparty,expected_settlement,reason\r\n",
    );
  });

  it.each([";;", "", '"', "\n", 1])("throws a TypeError for the delimiter %p", (delimiter) => {
    expect(() => toCSV(report, { delimiter: delimiter as string })).toThrow(TypeError);
  });
});

describe("toMarkdown", () => {
  it("renders the summary, the counts per type and the breaks", () => {
    expect(toMarkdown(report)).toMatchSnapshot();
  });

  it("says when there are no breaks", () => {
    expect(toMarkdown(clean)).toMatchSnapshot();
  });

  it("writes the expected settlement of pending breaks in the CSV", () => {
    const pending = confere([txn("ledger", "pay_1", 100, "2026-12-01")], [], {
      settlement: { calendar: { isBusinessDay: () => true, addBusinessDays: () => "2026-12-31" }, days: 30 },
      asOf: "2026-12-10",
    });

    expect(toCSV(pending)).toContain(",2026-12-31,");
  });
});

describe("locale option", () => {
  it.each([toTable, toCSV, toMarkdown])("throws a TypeError for an empty locale", (output) => {
    expect(() => output(report, { locale: "" })).toThrow(TypeError);
  });
});
