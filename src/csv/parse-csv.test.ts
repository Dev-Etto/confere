import { ConfereError, ErrorCode } from "confere";
import { parseCsv } from "confere/csv";
import type { CsvOptions } from "confere/csv";

const errorOf = (run: () => unknown): ConfereError => {
  try {
    run();
  } catch (error) {
    if (error instanceof ConfereError) {
      return error;
    }
    throw error;
  }
  throw new Error("expected a ConfereError");
};

describe("parseCsv", () => {
  it("reads the header and one record per line", () => {
    expect(parseCsv("id,amount,date\n1,10.50,2026-12-01\n2,3.00,2026-12-02\n")).toEqual([
      { id: "1", amount: "10.50", date: "2026-12-01" },
      { id: "2", amount: "3.00", date: "2026-12-02" },
    ]);
  });

  it("returns no records for an empty file or a header only", () => {
    expect(parseCsv("")).toEqual([]);
    expect(parseCsv("id,amount\n")).toEqual([]);
  });

  it("reads CRLF and CR line endings and a last line without a break", () => {
    expect(parseCsv("a,b\r\n1,2\r3,4")).toEqual([
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ]);
  });

  it("skips blank lines", () => {
    expect(parseCsv("a,b\n\n1,2\n\r\n3,4\n\n")).toEqual([
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ]);
  });

  it("keeps empty fields, also at the end of a line", () => {
    expect(parseCsv("a,b,c\n,,\n1,,3\n")).toEqual([
      { a: "", b: "", c: "" },
      { a: "1", b: "", c: "3" },
    ]);
  });

  it("reads quoted fields with the delimiter, line breaks and doubled quotes", () => {
    const csv = 'id,description\n1,"Pix, Ana"\n2,"two\nlines"\n3,"say ""hi"""\n4,""\n';

    expect(parseCsv(csv)).toEqual([
      { id: "1", description: "Pix, Ana" },
      { id: "2", description: "two\nlines" },
      { id: "3", description: 'say "hi"' },
      { id: "4", description: "" },
    ]);
  });

  it("keeps a quote inside an unquoted field as text", () => {
    expect(parseCsv('item,size\nTV,32"\n')).toEqual([{ item: "TV", size: '32"' }]);
  });

  it("does not trim values, only the column names", () => {
    expect(parseCsv(" id , name \n 1 , Ana \n")).toEqual([{ id: " 1 ", name: " Ana " }]);
  });

  it("removes the byte order mark", () => {
    expect(parseCsv("﻿id,name\n1,Ana\n")).toEqual([{ id: "1", name: "Ana" }]);
  });

  it("does not let a column named __proto__ change the prototype", () => {
    const [record] = parseCsv("__proto__,id\nx,1\n");

    expect(Object.getPrototypeOf(record)).toBe(Object.prototype);
    expect(Object.keys(record ?? {})).toEqual(["__proto__", "id"]);
  });

  describe("delimiter", () => {
    it.each([
      ["semicolon", "data;valor\n01/12/2026;1.234,56\n", { data: "01/12/2026", valor: "1.234,56" }],
      ["tab", "data\tvalor\n01/12/2026\t1234.56\n", { data: "01/12/2026", valor: "1234.56" }],
      ["pipe", "data|valor\n01/12/2026|1234.56\n", { data: "01/12/2026", valor: "1234.56" }],
      ["comma", "data,valor\n01/12/2026,1234.56\n", { data: "01/12/2026", valor: "1234.56" }],
    ])("detects a %s from the first line", (_name, csv, record) => {
      expect(parseCsv(csv)).toEqual([record]);
    });

    it("detects the delimiter when a quoted header holds a line break", () => {
      expect(parseCsv('"Data\nLanc";"Valor"\n01/12;10,00\n')).toEqual([{ "Data\nLanc": "01/12", Valor: "10,00" }]);
    });

    it("ignores delimiters inside quotes when detecting", () => {
      expect(parseCsv('"a;b;c",d\n1,2\n')).toEqual([{ "a;b;c": "1", d: "2" }]);
    });

    it("prefers a semicolon on a tie with a comma, as in a decimal comma", () => {
      expect(parseCsv("1;10,50\n", { header: ["id", "valor"] })).toEqual([{ id: "1", valor: "10,50" }]);
    });

    it("uses a comma when the first line has no candidate", () => {
      expect(parseCsv("id\n1\n2\n")).toEqual([{ id: "1" }, { id: "2" }]);
    });

    it("uses the given delimiter", () => {
      expect(parseCsv("a,b;c\n1,2;3\n", { delimiter: ";" })).toEqual([{ "a,b": "1,2", c: "3" }]);
    });
  });

  it("uses the given quote", () => {
    expect(parseCsv("id,name\n1,'Ana, Bia'\n", { quote: "'" })).toEqual([{ id: "1", name: "Ana, Bia" }]);
  });

  describe("header", () => {
    it("takes the column names when the file has no header line", () => {
      const records = parseCsv("1;10,50\n2;3,00\n", { header: ["id", "valor"] });

      expect(records).toEqual([
        { id: "1", valor: "10,50" },
        { id: "2", valor: "3,00" },
      ]);
    });

    it("skips the lines before the header", () => {
      const csv = "Banco Exemplo\nAgência: 0001; Conta: 12345-6\ndata;valor\n01/12/2026;10,00\n";

      expect(parseCsv(csv, { skipLines: 2 })).toEqual([{ data: "01/12/2026", valor: "10,00" }]);
    });

    it("returns no records when every line is skipped", () => {
      expect(parseCsv("a\nb\n", { skipLines: 5 })).toEqual([]);
    });
  });

  describe("encoding", () => {
    it("decodes UTF-8 bytes by default", () => {
      const bytes = new TextEncoder().encode("descrição;valor\nPão;1,00\n");

      expect(parseCsv(bytes)).toEqual([{ descrição: "Pão", valor: "1,00" }]);
    });

    it("decodes Latin-1 bytes", () => {
      const bytes = Uint8Array.from([0x6e, 0x6f, 0x6d, 0x65, 0x0a, 0x4a, 0x6f, 0xe3, 0x6f, 0x0a]);

      expect(parseCsv(bytes, { encoding: "latin1" })).toEqual([{ nome: "João" }]);
    });

    it("decodes a Node.js Buffer", () => {
      expect(parseCsv(Buffer.from("a,b\n1,2\n"))).toEqual([{ a: "1", b: "2" }]);
    });

    it("removes the byte order mark of UTF-8 bytes", () => {
      const bytes = Uint8Array.from([0xef, 0xbb, 0xbf, ...new TextEncoder().encode("id\n1\n")]);

      expect(parseCsv(bytes)).toEqual([{ id: "1" }]);
    });

    it("throws CONFERE_INVALID_CSV with a hint when the bytes are not UTF-8", () => {
      const error = errorOf(() => parseCsv(Uint8Array.from([0x4a, 0x6f, 0xe3, 0x6f]), {}));

      expect(error.code).toBe(ErrorCode.InvalidCsv);
      expect(error.message).toContain("not valid UTF-8");
      expect(error.hint).toContain('encoding: "latin1"');
    });
  });

  describe("errors with the line number", () => {
    it("reports a line with the wrong number of fields", () => {
      const error = errorOf(() => parseCsv("a,b,c\n1,2,3\n4,5\n"));

      expect(error.code).toBe(ErrorCode.InvalidCsv);
      expect(error.detail).toBe("line 3 has 2 fields, but the header has 3.");
    });

    it("counts skipped lines, blank lines and line breaks inside quotes", () => {
      const csv = 'preamble\nid,note\n1,"a\r\nb"\n\n2\n';

      expect(errorOf(() => parseCsv(csv, { skipLines: 1 })).detail).toBe("line 6 has 1 field, but the header has 2.");
    });

    it("reports a quoted field that is never closed, at the line it starts", () => {
      const error = errorOf(() => parseCsv('id,note\n1,ok\n2,"open\nstill open\n'));

      expect(error.detail).toBe("line 3: a quoted field is never closed.");
    });

    it("reports text after a closing quote", () => {
      expect(errorOf(() => parseCsv('id,note\n1,"a"b\n')).detail).toBe(
        "line 2: there is text after the closing quote of a field.",
      );
    });

    it("reports a column repeated in the header", () => {
      expect(errorOf(() => parseCsv("x\nid,id\n", { skipLines: 1 })).detail).toBe(
        'line 2: the column "id" appears more than once in the header.',
      );
    });
  });

  describe("options", () => {
    it.each<[string, CsvOptions]>([
      ["a delimiter longer than one character", { delimiter: ";;" }],
      ["a line break as delimiter", { delimiter: "\n" }],
      ["the quote as delimiter", { delimiter: '"' }],
      ["an empty quote", { quote: "" }],
      ["a line break as quote", { quote: "\r" }],
      ["a header that is not a list", { header: false as unknown as true }],
      ["a header with a repeated column", { header: ["id", "id"] }],
      ["a header with a non-string column", { header: [1] as unknown as string[] }],
      ["an unknown encoding", { encoding: "utf-16" as "utf-8" }],
      ["negative skipLines", { skipLines: -1 }],
      ["fractional skipLines", { skipLines: 1.5 }],
    ])("throws a TypeError for %s", (_name, options) => {
      expect(() => parseCsv("a\n1\n", options)).toThrow(TypeError);
    });
  });

  describe("performance", () => {
    const SIZE = 100_000;
    const TIME_BUDGET_MS = 2_000;

    it(`parses ${SIZE} lines in linear time`, () => {
      const lines = Array.from({ length: SIZE }, (_, i) => `${i};"Pix; cliente ${i}";${i},00;01/12/2026`);
      const csv = ["id;descricao;valor;data", ...lines].join("\r\n");

      const start = performance.now();
      const records = parseCsv(csv);
      const elapsed = performance.now() - start;

      expect(records).toHaveLength(SIZE);
      expect(records[SIZE - 1]).toEqual({
        id: `${SIZE - 1}`,
        descricao: `Pix; cliente ${SIZE - 1}`,
        valor: `${SIZE - 1},00`,
        data: "01/12/2026",
      });
      expect(elapsed).toBeLessThan(TIME_BUDGET_MS);
    });
  });
});
