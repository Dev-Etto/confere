import { confere, toCSV, toMarkdown, toTable } from "confere";
import { ledger, statement } from "confere/testing";

const report = confere(
  ledger([
    { id: "pay_1", amount: 10000, date: "2026-12-01", reference: "E1" },
    { id: "pay_2", amount: 25050, date: "2026-12-02", reference: "E2" },
    { id: "=HYPERLINK(1)", amount: 990, date: "2026-12-03", reference: "E3|x" },
    { id: "pay_4", amount: 123456, date: "2026-12-04", currency: "USD" },
  ]),
  statement([
    { id: "stmt_1", amount: 10000, date: "2026-12-01", reference: "E1" },
    { id: "stmt_2", amount: 25000, date: "2026-12-02", reference: "E2" },
    { id: 'stmt "9"|\nx', amount: 5000, date: "2026-12-05" },
  ]),
);
const clean = confere(
  ledger([{ id: "pay_1", amount: 100, date: "2026-12-01", reference: "E1" }]),
  statement([{ id: "stmt_1", amount: 100, date: "2026-12-01", reference: "E1" }]),
);
const single = ledger([{ id: "pay_1", amount: 100, date: "2026-12-01" }]);

describe("toTable", () => {
  it("renders the summary and the breaks", () => {
    expect(toTable(report)).toMatchSnapshot();
  });

  it("formats amounts in the given locale", () => {
    expect(toTable(report, { locale: "pt-BR" })).toMatchSnapshot();
  });

  it("counts a single break in the singular", () => {
    expect(toTable(confere(single, []))).toMatch(/^0 matched · 1 break · /);
  });

  it("says when there are no breaks", () => {
    expect(toTable(clean)).toBe("1 matched · 0 breaks · everything explained\n\nNo breaks: every transaction matched.");
  });
});

describe("toTable with many breaks", () => {
  const ROWS = 150_000;

  it(`renders ${ROWS} rows without running out of stack`, () => {
    const many = confere(
      Array.from({ length: ROWS }, (_, index) => ({
        id: `pay_${index}`,
        source: "ledger",
        amount: 100,
        currency: "BRL",
        date: "2026-12-01",
      })),
      [],
    );

    expect(toTable(many).split("\n")).toHaveLength(ROWS + 4);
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
    const pending = confere(single, [], {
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
