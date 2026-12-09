import { confere, Locale, toCSV, toMarkdown, toTable } from "confere";
import type { Locale as Language } from "confere";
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
      "type,source,id,date,currency,amount,amount_minor,reference,counterparty,expected_settlement,reason,rule\r\n",
    );
  });

  describe('with include: "all"', () => {
    const lines = toCSV(report, { include: "all" }).trimEnd().split("\r\n");
    const breakLines = toCSV(report).trimEnd().split("\r\n");

    it("keeps the same header, so tools that read columns by position still work", () => {
      expect(lines[0]).toBe(breakLines[0]);
    });

    it("writes the breaks first, then one line per matched transaction with its rule", () => {
      const matched = lines.slice(breakLines.length);

      expect(lines.slice(0, breakLines.length)).toEqual(breakLines);
      expect(matched).toEqual([
        'matched,ledger,pay_1,2026-12-01,BRL,R$100.00,10000,E1,,,"same reference ""E1"" and same amount",reference',
        'matched,bank,stmt_1,2026-12-01,BRL,R$100.00,10000,E1,,,"same reference ""E1"" and same amount",reference',
      ]);
    });

    it("throws a TypeError for anything else", () => {
      expect(() => toCSV(report, { include: "matches" as "all" })).toThrow(TypeError);
    });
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

describe("text from the files", () => {
  const withIds = (...ids: string[]) =>
    confere(
      ids.map((id) => ({ id, source: "ledger", amount: 100, currency: "BRL", date: "2026-12-01" })),
      [],
    );

  it("aligns the table by the columns a terminal shows, and turns control characters into spaces", () => {
    const lines = toTable(withIds("日本語", "éé", "e\u0301e\u0301", "\tcmd\u001b[31m")).split("\n").slice(4);
    const amountEnd = (line: string) => line.replace(/[\u0301]/g, "").replace(/[\u3040-\u9fff]/g, "xx").indexOf("R$");

    expect(new Set(lines.map(amountEnd)).size).toBe(1);
    expect(lines.some((line) => line.includes("\t") || line.includes("\u001b"))).toBe(false);
  });

  it("escapes backslashes in Markdown, so an escaped pipe in an id stays as written", () => {
    expect(toMarkdown(withIds("a\\|b"))).toContain("a\\\\\\|b");
  });
});

describe("locale option", () => {
  it.each([toTable, toCSV, toMarkdown])("throws a TypeError for an empty locale", (output) => {
    expect(() => output(report, { locale: "" })).toThrow(TypeError);
  });
});

describe("language option", () => {
  it("writes the labels in the language, and the amounts in the locale", () => {
    const table = toTable(report, { locale: "pt-BR", language: Locale.En });

    expect(table).toMatch(/^\d+ matched · \d+ breaks? · unexplained: R\$\s[\d.]+,\d{2}/);
    expect(toMarkdown(report, { locale: "en-US", language: Locale.PtBR })).toContain("## Conciliação");
  });

  it.each([toTable, toCSV, toMarkdown])("throws a TypeError for an unsupported language", (output) => {
    expect(() => output(report, { language: "fr" as Language })).toThrow(TypeError);
  });
});
