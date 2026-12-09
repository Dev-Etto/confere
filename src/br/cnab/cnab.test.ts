import { readFileSync } from "node:fs";

import { BreakType, ConfereError, ErrorCode, fromRecords, Reconciler } from "confere";
import { cnabLayouts, fromCnab, parseCnab, presets } from "confere/br";
import type { CnabLayout } from "confere/br";

const fixture = (name: string) => readFileSync(new URL(`../../../test/fixtures/cnab/${name}`, import.meta.url));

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

type Field = readonly [start: number, value: string];

const line = (width: number, fields: readonly Field[]): string =>
  fields.reduce((text, [start, value]) => text.slice(0, start - 1) + value + text.slice(start - 1 + value.length), " ".repeat(width));

const HEADER_240 = line(240, [[1, "001"], [8, "0"], [143, "2"]]);
const HEADER_400 = (bank: string) => line(400, [[1, "02RETORNO01COBRANCA"], [77, bank]]);
const TRAILER_240 = line(240, [[1, "001"], [4, "9999"], [8, "9"]]);

const segmentT = (fields: readonly Field[] = []) =>
  line(240, [[1, "001"], [8, "3"], [14, "T"], [16, "06"], [38, "123"], ...fields]);
const segmentU = (fields: readonly Field[] = []) =>
  line(240, [[1, "001"], [8, "3"], [14, "U"], [16, "06"], [78, "000000000001000"], [146, "02122026"], ...fields]);
const file240 = (...details: string[]) => [HEADER_240, ...details, TRAILER_240].join("\n");

describe("parseCnab", () => {
  it("reads a FEBRABAN CNAB 240 file in Latin-1 with CRLF, joining the segments T and U", () => {
    const records = parseCnab(fixture("febraban-240-banco-do-brasil.ret"));

    expect(records[0]).toEqual({
      line: 3,
      bank: "001",
      format: 240,
      layout: "febraban-240",
      occurrence: "06",
      settled: true,
      nossoNumero: "12345670000000101",
      seuNumero: "NF-1001",
      companyReference: "pedido-1001",
      payerName: "CLIENTE AÇÃO UM",
      payerDocument: "000012345678909",
      dueDate: "2026-11-30",
      occurrenceDate: "2026-12-01",
      creditDate: "2026-12-02",
      faceAmount: 15000,
      paidAmount: 15000,
      netAmount: 14750,
      feeAmount: 250,
      interestAmount: 0,
      discountAmount: 0,
      rebateAmount: 0,
    });
    expect(records.map(({ line, occurrence, settled }) => [line, occurrence, settled])).toEqual([
      [3, "06", true],
      [5, "17", true],
      [7, "02", false],
      [9, "09", false],
      [11, "06", true],
    ]);
    expect(records[2]?.creditDate).toBeUndefined();
  });

  it("reads an Itaú CNAB 400 file with LF and DDMMYY dates", () => {
    const records = parseCnab(fixture("itau-400.ret"));

    expect(records[2]).toEqual({
      line: 4,
      bank: "341",
      format: 400,
      layout: "itau-400",
      occurrence: "08",
      settled: true,
      nossoNumero: "00001003",
      seuNumero: "NF-2003",
      companyReference: "pedido-2003",
      payerName: "CLIENTE ITAU TRES",
      dueDate: "2026-11-20",
      occurrenceDate: "2026-12-01",
      creditDate: "2026-12-03",
      faceAmount: 12000,
      paidAmount: 12360,
      feeAmount: 190,
      interestAmount: 360,
      discountAmount: 0,
      rebateAmount: 0,
    });
    expect(records.map(({ occurrence, settled, reasons }) => [occurrence, settled, reasons])).toEqual([
      ["06", true, undefined],
      ["02", false, undefined],
      ["08", true, undefined],
      ["03", false, "03"],
    ]);
  });

  it("reads a Bradesco CNAB 400 file, with the nosso número without its check digit", () => {
    const records = parseCnab(fixture("bradesco-400.ret"));

    expect(records.map(({ layout, nossoNumero, occurrence, settled, paidAmount }) => [layout, nossoNumero, occurrence, settled, paidAmount])).toEqual([
      ["bradesco-400", "00000003001", "06", true, 25000],
      ["bradesco-400", "00000003002", "17", true, 7140],
      ["bradesco-400", "00000003003", "02", false, 0],
      ["bradesco-400", "00000003004", "03", false, 0],
    ]);
    expect(records[3]?.reasons).toBe("0024");
  });

  it("reads a Santander CNAB 400 file, with the nosso número and its check digit", () => {
    const records = parseCnab(fixture("santander-400.ret"));

    expect(records.map(({ layout, nossoNumero, occurrence, settled, paidAmount }) => [layout, nossoNumero, occurrence, settled, paidAmount])).toEqual([
      ["santander-400", "00040010", "06", true, 18000],
      ["santander-400", "00040029", "17", true, 9180],
      ["santander-400", "00040037", "02", false, 0],
      ["santander-400", "00040045", "03", false, 0],
    ]);
    expect(records[0]).toMatchObject({
      bank: "033",
      seuNumero: "NF-4001",
      companyReference: "pedido-4001",
      payerName: "CLIENTE EXEMPLO UM",
      dueDate: "2026-11-30",
      occurrenceDate: "2026-12-02",
      creditDate: "2026-12-03",
      faceAmount: 18000,
      feeAmount: 290,
    });
    expect(records[1]?.interestAmount).toBe(180);
    expect(records[3]?.reasons).toBe("002000000");
  });

  it("throws when a segment U has no segment T of its own, instead of joining it to the previous record", () => {
    const text = file240(segmentT(), segmentU(), segmentU([[78, "000000000002050"]]));

    expect(errorOf(() => parseCnab(text)).detail).toMatch(/^line 4 /);
  });

  it("reads text as well as bytes", () => {
    const bytes = fixture("itau-400.ret");

    expect(parseCnab(bytes.toString("latin1"))).toEqual(parseCnab(bytes));
  });

  it("reads UTF-8 bytes when told so", () => {
    const text = fixture("febraban-240-banco-do-brasil.ret").toString("latin1");

    expect(parseCnab(Buffer.from(text, "utf8"), { encoding: "utf-8" })[0]?.payerName).toBe("CLIENTE AÇÃO UM");
    expect(errorOf(() => parseCnab(Buffer.from(text, "utf8"))).detail).toBe(
      "line 3 has 242 characters, but the file is CNAB 240.",
    );
  });

  it("leaves out blank amounts and zero dates, and keeps an empty nosso número and occurrence", () => {
    const blanks: Field[] = [[16, "  "], [38, " ".repeat(20)], [82, " ".repeat(15)], [74, "000000"]];
    const [record] = parseCnab(file240(segmentT(blanks), segmentU([[16, "  "]])));

    expect(record).toMatchObject({ nossoNumero: "", occurrence: "", settled: false });
    expect(record).not.toHaveProperty("faceAmount");
    expect(record).not.toHaveProperty("dueDate");
  });

  it("skips segments the layout does not read, and keeps a segment T without its U", () => {
    const segmentY = line(240, [[1, "001"], [8, "3"], [14, "Y"]]);
    const records = parseCnab(file240(segmentT(), segmentY, segmentT([[16, "02"]])));

    expect(records.map(({ line, occurrence, paidAmount }) => [line, occurrence, paidAmount])).toEqual([
      [2, "06", undefined],
      [4, "02", undefined],
    ]);
  });

  describe("layouts", () => {
    const fictional400: CnabLayout = {
      name: "fictional-400",
      format: 400,
      banks: ["999"],
      segments: [
        {
          match: { 1: "7" },
          fields: { nossoNumero: [2, 11], occurrence: [12, 13], paidAmount: [14, 26], creditDate: [27, 34] },
        },
      ],
      settled: ["01"],
    };

    it("reads a bank with a layout given by the user", () => {
      const detail = line(400, [[1, "7"], [2, "0000004242"], [12, "01"], [14, "0000000009900"], [27, "05122026"]]);
      const records = parseCnab([HEADER_400("999"), detail, line(400, [[1, "9"]])].join("\n"), { layouts: [fictional400] });

      expect(records).toEqual([
        {
          line: 2,
          bank: "999",
          format: 400,
          layout: "fictional-400",
          occurrence: "01",
          settled: true,
          nossoNumero: "0000004242",
          paidAmount: 9900,
          creditDate: "2026-12-05",
        },
      ]);
    });

    it("reads another bank with the positions of a built-in layout", () => {
      const inter: CnabLayout = { ...cnabLayouts.febraban240, name: "inter-240", banks: ["077"] };
      const text = file240(segmentT(), segmentU()).replaceAll(/^001/gm, "077");

      expect(parseCnab(text, { layouts: [inter] })[0]?.layout).toBe("inter-240");
    });

    it("tries the user's layouts before the built-in ones", () => {
      const itau: CnabLayout = { ...cnabLayouts.itau400, name: "my-itau", settled: ["02"] };

      expect(parseCnab(fixture("itau-400.ret"), { layouts: [itau] }).map((record) => [record.layout, record.settled])).toEqual([
        ["my-itau", false],
        ["my-itau", true],
        ["my-itau", false],
        ["my-itau", false],
      ]);
    });

    it("ships FEBRABAN 240, Itaú 400 and Bradesco 400", () => {
      expect(Object.values(cnabLayouts).map(({ name, format, banks, settled }) => ({ name, format, banks, settled }))).toEqual([
        { name: "febraban-240", format: 240, banks: ["001", "033", "104", "237", "341", "748", "756"], settled: ["06", "17"] },
        { name: "itau-400", format: 400, banks: ["341"], settled: ["06", "07", "08"] },
        { name: "bradesco-400", format: 400, banks: ["237"], settled: ["06", "15", "17"] },
        { name: "santander-400", format: 400, banks: ["033"], settled: ["06", "07", "08", "15", "17"] },
      ]);
    });

    const segment = fictional400.segments[0];
    const withSegment = (change: object): unknown => ({ ...fictional400, segments: [{ ...segment, ...change }] });

    it.each([
      [null, "layouts[0] must have a name."],
      [{ ...fictional400, name: "" }, "layouts[0] must have a name."],
      [{ ...fictional400, format: 250 }, "layouts[0] format must be 240 or 400, got 250."],
      [{ ...fictional400, banks: ["99"] }, 'layouts[0] banks must be a list of three-digit bank codes, e.g. ["341"].'],
      [{ ...fictional400, settled: "01" }, 'layouts[0] settled must be a list of occurrence codes, e.g. ["06"].'],
      [{ ...fictional400, segments: [] }, "layouts[0] segments must be a non-empty list of { match, fields }."],
      [{ ...fictional400, segments: [null] }, "layouts[0] segments must be a non-empty list of { match, fields }."],
      [withSegment({ match: {} }), 'layouts[0] segments[0].match must map positions to text, e.g. { 8: "3", 14: "T" }.'],
      [withSegment({ match: { 400: "12" } }), 'layouts[0] segments[0].match must map positions to text, e.g. { 8: "3", 14: "T" }.'],
      [withSegment({ match: { 1: "" } }), 'layouts[0] segments[0].match must map positions to text, e.g. { 8: "3", 14: "T" }.'],
      [
        withSegment({ fields: { ...segment?.fields, valor: [1, 2] } }),
        "layouts[0] segments[0].fields.valor is not a field confere reads. See the CnabFieldName type.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, paidAmount: [26, 14] } }),
        "layouts[0] segments[0].fields.paidAmount must be [start, end], with 1 <= start <= end <= 400.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, paidAmount: [0, 14] } }),
        "layouts[0] segments[0].fields.paidAmount must be [start, end], with 1 <= start <= end <= 400.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, paidAmount: [390, 401] } }),
        "layouts[0] segments[0].fields.paidAmount must be [start, end], with 1 <= start <= end <= 400.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, paidAmount: [1.5, 2] } }),
        "layouts[0] segments[0].fields.paidAmount must be [start, end], with 1 <= start <= end <= 400.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, paidAmount: "14-26" } }),
        "layouts[0] segments[0].fields.paidAmount must be [start, end], with 1 <= start <= end <= 400.",
      ],
      [
        withSegment({ fields: { ...segment?.fields, creditDate: [27, 33] } }),
        "layouts[0] segments[0].fields.creditDate must have 8 positions (DDMMYYYY) or 6 (DDMMYY).",
      ],
      [withSegment({ fields: { nossoNumero: [2, 11] } }), "layouts[0] has no occurrence field in any segment."],
    ])("rejects an invalid layout: %j", (layout, message) => {
      expect(() => parseCnab(HEADER_400("999"), { layouts: [layout as CnabLayout] })).toThrow(
        new TypeError(`parseCnab: ${message}`),
      );
    });

    it("rejects layouts that are not a list", () => {
      expect(() => parseCnab(HEADER_400("999"), { layouts: fictional400 as unknown as CnabLayout[] })).toThrow(
        new TypeError("parseCnab: layouts must be a list of CNAB layouts."),
      );
    });
  });

  it("rejects an unknown encoding", () => {
    expect(() => parseCnab("", { encoding: "ascii" as "latin1" })).toThrow(
      new TypeError('parseCnab: encoding must be "latin1" or "utf-8", got "ascii".'),
    );
  });

  describe("errors", () => {
    it.each([
      ["an empty file", "\r\n  \n", "the CNAB file is empty."],
      ["a line that is not 240 or 400 wide", `\n${"0".repeat(100)}\n`, "line 2 has 100 characters, but CNAB lines have 240 or 400."],
      ["a line of another width", file240(segmentT().slice(1)), "line 2 has 239 characters, but the file is CNAB 240."],
      ["a remessa header", HEADER_240.slice(0, 142) + "1" + HEADER_240.slice(143), 'line 1 is not the header of a CNAB 240 return file ("retorno").'],
      [
        "an unknown bank",
        HEADER_400("104"),
        'no CNAB 400 layout reads bank "104". Layouts for CNAB 400: itau-400, bradesco-400, santander-400.',
      ],
      ["a segment U without its T", file240(segmentU()), "line 2 continues a record, but no record of layout febraban-240 started before it."],
      ["an amount with letters", file240(segmentT([[82, "0000000001O.00"]])), 'line 2: faceAmount "0000000001O.00 " is not an amount.'],
      ["a date that does not exist", file240(segmentT([[74, "31112026"]])), 'line 2: dueDate "31112026" is not a date.'],
      ["a date with letters", file240(segmentT(), segmentU([[146, "02/12/26"]])), 'line 3: creditDate "02/12/26" is not a date.'],
    ])("rejects %s", (_, input, detail) => {
      const error = errorOf(() => parseCnab(input));

      expect(error.code).toBe(ErrorCode.InvalidCnab);
      expect(error.detail).toBe(detail);
    });

    it("lists every layout of the format when none reads the bank", () => {
      expect(errorOf(() => parseCnab(HEADER_240.replace("001", "260"))).detail).toBe(
        'no CNAB 240 layout reads bank "260". Layouts for CNAB 240: febraban-240.',
      );
    });

    it("lists the user's layouts too, and links to how to add a bank", () => {
      const only400 = { ...cnabLayouts.itau400, banks: ["104"] };
      const error = errorOf(() => parseCnab(HEADER_400("999"), { layouts: [only400] }));

      expect(error.detail).toBe('no CNAB 400 layout reads bank "999". Layouts for CNAB 400: itau-400, itau-400, bradesco-400, santander-400.');
      expect(error.hint).toContain("docs/cnab.md#how-to-add-a-bank");
    });
  });
});

describe("fromCnab", () => {
  it("reads the paid boletos as BRL transactions, keeping each record", () => {
    const txns = fromCnab(fixture("febraban-240-banco-do-brasil.ret"), { source: "bank" });

    expect(txns.map(({ original, ...txn }) => [txn, original?.occurrence])).toEqual([
      [
        {
          id: "12345670000000101:3",
          source: "bank",
          amount: 15000,
          currency: "BRL",
          date: "2026-12-02",
          reference: "12345670000000101",
          counterparty: "CLIENTE AÇÃO UM",
        },
        "06",
      ],
      [
        {
          id: "12345670000000102:5",
          source: "bank",
          amount: 20500,
          currency: "BRL",
          date: "2026-12-02",
          reference: "12345670000000102",
          counterparty: "CLIENTE DOIS",
        },
        "17",
      ],
      [
        {
          id: "12345670000000105:11",
          source: "bank",
          amount: 9990,
          currency: "BRL",
          date: "2026-12-03",
          reference: "12345670000000105",
          counterparty: "CLIENTE CINCO",
        },
        "06",
      ],
    ]);
  });

  it("reads CNAB 400 files of Itaú and Bradesco", () => {
    expect(fromCnab(fixture("itau-400.ret"), { source: "itau" }).map(({ id, amount, date }) => [id, amount, date])).toEqual([
      ["00001001:2", 15000, "2026-12-02"],
      ["00001003:4", 12360, "2026-12-03"],
    ]);
    expect(fromCnab(fixture("bradesco-400.ret"), { source: "bradesco" }).map(({ reference, amount }) => [reference, amount])).toEqual([
      ["00000003001", 25000],
      ["00000003002", 7140],
    ]);
  });

  it("uses the occurrence date when there is no credit date", () => {
    const [txn] = fromCnab(file240(segmentT(), segmentU([[138, "01122026"], [146, "00000000"]])), { source: "bank" });

    expect(txn?.date).toBe("2026-12-01");
  });

  it("takes the reference from the given function, and leaves an empty nosso número out", () => {
    const text = file240(segmentT([[38, " ".repeat(20)], [59, "NF-9"]]), segmentU());

    expect(fromCnab(text, { source: "bank" })[0]).not.toHaveProperty("reference");
    expect(fromCnab(text, { source: "bank", reference: (record) => record.seuNumero })[0]?.reference).toBe("NF-9");
  });

  it.each([
    ["no amount paid", file240(segmentT()), "line 2: the boleto is settled, but the record has no paid amount."],
    [
      "no date",
      file240(segmentT(), segmentU([[146, "00000000"]])),
      "line 2: the boleto is settled, but the record has no credit or occurrence date.",
    ],
  ])("rejects a paid boleto with %s", (_, input, detail) => {
    const error = errorOf(() => fromCnab(input, { source: "bank" }));

    expect(error.code).toBe(ErrorCode.InvalidCnab);
    expect(error.detail).toBe(detail);
  });

  it("rejects an invalid source or reference", () => {
    const text = fixture("itau-400.ret");

    expect(() => fromCnab(text, { source: "" })).toThrow(TypeError);
    expect(() => fromCnab(text, { source: "bank", reference: "seuNumero" as never })).toThrow(
      new TypeError("fromCnab: reference must be a function, e.g. (record) => record.seuNumero."),
    );
  });
});

describe("confere/br end to end: boletos against a CNAB return file", () => {
  const boletos = fromRecords(
    [
      { id: "bol_101", nosso_numero: "1234567/0000000101", valor: 15000, pago_em: "2026-12-01" },
      { id: "bol_102", nosso_numero: "1234567/0000000102", valor: 20000, pago_em: "2026-12-01" },
      { id: "bol_105", nosso_numero: "1234567/0000000105", valor: 9990, pago_em: "2026-12-02" },
      { id: "bol_106", nosso_numero: "1234567/0000000106", valor: 4000, pago_em: "2026-12-02" },
    ],
    { id: "id", amount: "valor", date: "pago_em", reference: "nosso_numero" },
    { source: "ledger", currency: "BRL" },
  );
  const bank = fromCnab(fixture("febraban-240-banco-do-brasil.ret"), { source: "bank" });
  const report = new Reconciler(presets.boleto()).run(boletos, bank, { asOf: "2026-12-07" });

  it("matches by nosso número, whatever the formatting, and flags the interest and the missing payment", () => {
    expect(report.matches.map((match) => [match.rule, match.left[0]?.id, match.right[0]?.id])).toEqual([
      ["boleto", "bol_101", "12345670000000101:3"],
      ["boleto", "bol_105", "12345670000000105:11"],
    ]);
    expect(report.breaks.map((brk) => [brk.type, [...brk.left, ...brk.right].map((txn) => txn.id)])).toEqual([
      [BreakType.AmountMismatch, ["bol_102", "12345670000000102:5"]],
      [BreakType.MissingExternal, ["bol_106"]],
    ]);
  });
});
