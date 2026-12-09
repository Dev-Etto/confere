import { readFileSync } from "node:fs";

import { ConfereError, ErrorCode } from "confere";
import { fromOfx, parseOfx } from "confere/ofx";
import type { FromOfxOptions, OfxOptions } from "confere/ofx";

const fixture = (name: string) => readFileSync(new URL(`../../test/fixtures/ofx/${name}`, import.meta.url));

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

const sgml = (transactions: string, header = "<CURDEF>BRL") =>
  ["OFXHEADER:100", "DATA:OFXSGML", "", "<OFX>", "<STMTRS>", header, "<BANKTRANLIST>", transactions, "</BANKTRANLIST>", "</STMTRS>", "</OFX>"].join(
    "\n",
  );

const BYTE_ORDER_MARK = "\uFEFF";
const transaction = (fields: string) => `<STMTTRN>\n${fields}\n</STMTTRN>`;
const VALID = "<TRNTYPE>CREDIT\n<DTPOSTED>20261201\n<TRNAMT>10.00\n<FITID>1";

describe("parseOfx", () => {
  it("reads OFX 1.x (SGML) in Latin-1, with a decimal comma, from the CHARSET header", () => {
    const [statement] = parseOfx(fixture("sgml-latin1-checking.ofx"));

    expect(statement).toEqual({
      currency: "BRL",
      account: { bankId: "0341", branchId: "0001", accountId: "12345-6", type: "CHECKING" },
      transactions: [
        {
          fitId: "20261201001",
          type: "CREDIT",
          date: "2026-12-01",
          amount: 123456,
          currency: "BRL",
          memo: "PIX RECEBIDO JOÃO",
          checkNumber: "000001",
          accountId: "12345-6",
        },
        {
          fitId: "20261202001",
          type: "DEBIT",
          date: "2026-12-02",
          amount: -1290,
          currency: "BRL",
          memo: "TARIFA PACOTE & SERVIÇOS",
          accountId: "12345-6",
        },
      ],
      balance: { amount: 122166, date: "2026-12-05" },
    });
  });

  it("reads OFX 1.x with closing tags in UTF-8", () => {
    const [statement] = parseOfx(fixture("sgml-closed-tags-utf8.ofx"));

    expect(statement?.account).toEqual({ bankId: "0260", accountId: "987654-3", type: "CHECKING" });
    expect(statement?.transactions.map(({ fitId, amount, memo }) => ({ fitId, amount, memo }))).toEqual([
      { fitId: "6a1b2c3d-0001", amount: 10000, memo: "Transferência recebida pelo Pix - MARIA" },
      { fitId: "6a1b2c3d-0002", amount: -4550, memo: "Compra no débito" },
    ]);
    expect(statement?.balance).toBeUndefined();
  });

  it("reads OFX 2.x (XML): payee name, check and reference numbers, entities and a transaction currency", () => {
    const [statement] = parseOfx(fixture("xml-v2-checking.ofx"));

    expect(statement?.currency).toBe("USD");
    expect(statement?.transactions).toEqual([
      {
        fitId: "202612010001",
        type: "DIRECTDEP",
        date: "2026-12-01",
        amount: 250000,
        currency: "USD",
        name: "ACME PAYROLL",
        accountId: "000111222",
      },
      {
        fitId: "202612020001",
        type: "CHECK",
        date: "2026-12-02",
        amount: -12050,
        currency: "USD",
        name: "Smith & Sons",
        checkNumber: "1042",
        referenceNumber: "REF-1042",
        accountId: "000111222",
      },
      {
        fitId: "202612030001",
        type: "POS",
        date: "2026-12-03",
        amount: -5000,
        currency: "EUR",
        name: "CAFE PARIS",
        accountId: "000111222",
      },
    ]);
    expect(statement?.balance).toEqual({ amount: 232950, date: "2026-12-05" });
  });

  it("reads a credit card statement", () => {
    const [statement] = parseOfx(fixture("sgml-credit-card.ofx"));

    expect(statement?.account).toEqual({ accountId: "5162XXXXXXXX1234", type: "CREDITCARD" });
    expect(statement?.transactions[0]?.amount).toBe(-8990);
  });

  it("reads a statement with no transaction list", () => {
    const text = "<OFX><STMTRS><CURDEF>BRL<LEDGERBAL><BALAMT>10.00<DTASOF>20261201</LEDGERBAL></STMTRS></OFX>";

    expect(parseOfx(text)).toEqual([{ currency: "BRL", account: {}, transactions: [], balance: { amount: 1000, date: "2026-12-01" } }]);
  });

  it("reads every statement of a file, from text", () => {
    const text = [fixture("sgml-credit-card.ofx"), fixture("xml-v2-checking.ofx")].map(String).join("\n");

    expect(parseOfx(text).map((statement) => statement.currency)).toEqual(["BRL", "USD"]);
  });

  it("uses the given encoding over the header", () => {
    const [statement] = parseOfx(fixture("sgml-latin1-checking.ofx"), { encoding: "utf-8" });

    expect(statement?.transactions[0]?.memo).toBe("PIX RECEBIDO JO�O");
  });

  it("removes the byte order mark and reads numeric entities and lower-case tags", () => {
    const text = `${BYTE_ORDER_MARK}${sgml(transaction("<trntype>CREDIT\n<dtposted>20261201\n<trnamt>+.5\n<fitid>1\n<memo>caf&#233;"))}`;

    expect(parseOfx(text)[0]?.transactions).toEqual([
      { fitId: "1", type: "CREDIT", date: "2026-12-01", amount: 50, currency: "BRL", memo: "café" },
    ]);
  });

  it("reads an amount without decimals", () => {
    expect(parseOfx(sgml(transaction(VALID.replace("10.00", "-10"))))[0]?.transactions[0]?.amount).toBe(-1000);
  });

  it("keeps an unknown entity as text", () => {
    const [statement] = parseOfx(sgml(transaction(`${VALID}\n<MEMO>a &nbsp; b`)));

    expect(statement?.transactions[0]?.memo).toBe("a &nbsp; b");
  });

  describe("errors with the line number", () => {
    it("throws when the file has no statement", () => {
      const error = errorOf(() => parseOfx("<html>error</html>"));

      expect(error.code).toBe(ErrorCode.InvalidOfx);
      expect(error.detail).toBe("the file has no bank (STMTRS) or credit card (CCSTMTRS) statement.");
    });

    it("throws when the statement has no currency", () => {
      expect(errorOf(() => parseOfx(sgml(transaction(VALID), ""))).detail).toBe("line 5: STMTRS has no CURDEF.");
    });

    it.each([
      ["TRNTYPE", "<DTPOSTED>20261201\n<TRNAMT>10.00\n<FITID>1"],
      ["DTPOSTED", "<TRNTYPE>CREDIT\n<TRNAMT>10.00\n<FITID>1"],
      ["TRNAMT", "<TRNTYPE>CREDIT\n<DTPOSTED>20261201\n<FITID>1"],
    ])("throws when a transaction has no %s", (field, fields) => {
      expect(errorOf(() => parseOfx(sgml(transaction(fields)))).detail).toBe(`line 8: STMTTRN has no ${field}.`);
    });

    it.each(["2026-12-01", "20261341"])("throws for the date %s", (date) => {
      const error = errorOf(() => parseOfx(sgml(transaction(VALID.replace("20261201", date)))));

      expect(error.detail).toBe(`line 8: DTPOSTED "${date}" is not a date in YYYYMMDD format.`);
    });

    it.each(["1.234.56", "1,234,56", "abc", "-", "10.", "1 234", "1.234 567,89"])("throws for the amount %s", (amount) => {
      const error = errorOf(() => parseOfx(sgml(transaction(VALID.replace("10.00", amount)))));

      expect(error.detail).toBe(`line 8: TRNAMT "${amount}" is not an amount.`);
    });

    it("keeps the code of an amount with too many decimals, at its line", () => {
      const error = errorOf(() => parseOfx(sgml(transaction(VALID.replace("10.00", "10.001")))));

      expect(error.code).toBe(ErrorCode.TooManyDecimals);
      expect(error.detail).toMatch(/^line 8: /);
    });

    it("keeps the code of an invalid currency, at its line", () => {
      const error = errorOf(() => parseOfx(sgml(transaction(VALID), "<CURDEF>R$")));

      expect(error.code).toBe(ErrorCode.InvalidCurrency);
      expect(error.detail).toMatch(/^line 8: /);
    });
  });

  it.each<OfxOptions>([{ encoding: "utf-16" as "utf-8" }])("throws a TypeError for an invalid encoding", (options) => {
    expect(() => parseOfx("", options)).toThrow(TypeError);
  });
});

describe("OFX quirks", () => {
  it("reads transactions whose tag is never closed", () => {
    const text = sgml(["<STMTTRN>", VALID, "<STMTTRN>", VALID.replace("<FITID>1", "<FITID>2")].join("\n"));

    expect(parseOfx(text)[0]?.transactions.map((t) => t.fitId)).toEqual(["1", "2"]);
  });

  it("reads hex entities and keeps an entity beyond Unicode as text", () => {
    const [statement] = parseOfx(sgml(transaction(`${VALID}\n<MEMO>&#x41;&#99999999;`)));

    expect(statement?.transactions[0]?.memo).toBe("A&#99999999;");
  });

  it("reads a file with no declared encoding as Latin-1 when it is not UTF-8", () => {
    const text = sgml(transaction(`${VALID}\n<MEMO>JOÃO`)).replace("DATA:OFXSGML", "DATA:OFXSGML");
    const bytes = new Uint8Array(Buffer.from(text, "latin1"));

    expect(parseOfx(bytes)[0]?.transactions[0]?.memo).toBe("JOÃO");
  });

  it("reads a UTF-8 file with no declared encoding", () => {
    const bytes = new TextEncoder().encode(sgml(transaction(`${VALID}\n<MEMO>JOÃO`)));

    expect(parseOfx(bytes)[0]?.transactions[0]?.memo).toBe("JOÃO");
  });

  it("reads the header's UTF-8 declaration", () => {
    const bytes = new TextEncoder().encode(`ENCODING:UTF-8\n${sgml(transaction(`${VALID}\n<MEMO>JOÃO`))}`);

    expect(parseOfx(bytes)[0]?.transactions[0]?.memo).toBe("JOÃO");
  });
});

describe("files as banks write them", () => {
  const read = (name: string) => parseOfx(fixture(name))[0];
  const amounts = (name: string) => read(name)?.transactions.map((transaction) => transaction.amount);

  it("leaves out a balance with no date (DTASOF 00000000), and reads the transactions", () => {
    const statement = read("sgml-zero-balance-date.ofx");

    expect(statement?.balance).toBeUndefined();
    expect(statement?.transactions.map(({ fitId, date, amount }) => [fitId, date, amount])).toEqual([
      ["N10001", "2026-12-01", -22753],
      ["N10002", "2026-12-03", 150000],
    ]);
  });

  it("leaves out a balance whose date is not padded, and reads thousands, BRC and amounts in millions", () => {
    const statement = read("sgml-thousands-brc-currency.ofx");

    expect(statement?.currency).toBe("BRL");
    expect(statement?.balance).toBeUndefined();
    expect(amounts("sgml-thousands-brc-currency.ofx")).toEqual([600000000, -19875, -30340]);
  });

  it.each([
    "<BALAMT>1.234\n<DTASOF>20261201",
    "<BALAMT>abc\n<DTASOF>20261201",
    "<DTASOF>20261201",
    "<BALAMT>10.00",
  ])("leaves out a balance that cannot be read: %p", (balance) => {
    const text = sgml(transaction(VALID)).replace("</STMTRS>", `<LEDGERBAL>\n${balance}\n</LEDGERBAL>\n</STMTRS>`);

    expect(parseOfx(text)[0]).not.toHaveProperty("balance");
    expect(parseOfx(text)[0]?.transactions).toHaveLength(1);
  });

  it("reads transactions with no FITID", () => {
    const statement = read("sgml-no-fitid.ofx");

    expect(statement?.transactions.map(({ fitId, memo }) => [fitId, memo])).toEqual([
      [undefined, "CXE     001958 SAQUE"],
      [undefined, "CXE     001959 SAQUE"],
      [undefined, "DEP DINHEIRO AG ÇÃO"],
    ]);
  });

  it("skips the balance lines: zero with no FITID, or an amount with no digits", () => {
    expect(read("sgml-closed-balance-lines.ofx")?.transactions.map((transaction) => transaction.name)).toEqual([
      "Pix - Enviado",
      "Pix - Enviado",
    ]);
    expect(amounts("sgml-blank-amount-repeated-fitid.ofx")).toEqual([-24500, -24500, 8000, 127]);
  });

  it("reads UTF-8 bytes under a Windows-1252 header, and a UTF-8 header written with spaces", () => {
    expect(read("sgml-utf8-declared-1252.ofx")?.transactions.map((transaction) => transaction.memo)).toContain("Ajuste a crédito");
    expect(read("sgml-spaced-header.ofx")?.transactions[0]).toMatchObject({ amount: -3000, memo: "Pix enviado - Mercearia São João" });
  });

  it("numbers the lines of a file with CR line endings", () => {
    const text = sgml(transaction("<TRNTYPE>CREDIT\n<TRNAMT>10.00\n<FITID>1")).replaceAll("\n", "\r");

    expect(errorOf(() => parseOfx(text)).detail).toBe("line 8: STMTTRN has no DTPOSTED.");
  });
});

describe("fromOfx", () => {
  it("takes the id from the given function, e.g. for FITIDs repeated across accounts", () => {
    const txns = fromOfx(fixture("xml-v2-checking.ofx"), { source: "bank", id: (t) => `${t.accountId}:${t.fitId}` });

    expect(txns[0]?.id).toBe("000111222:202612010001");
  });

  it("converts every transaction to a Txn, with the FITID as id and reference", () => {
    const txns = fromOfx(fixture("xml-v2-checking.ofx"), { source: "bank" });

    expect(txns[1]).toEqual({
      id: "202612020001",
      source: "bank",
      amount: -12050,
      currency: "USD",
      date: "2026-12-02",
      reference: "202612020001",
      counterparty: "Smith & Sons",
      original: {
        fitId: "202612020001",
        type: "CHECK",
        date: "2026-12-02",
        amount: -12050,
        currency: "USD",
        name: "Smith & Sons",
        checkNumber: "1042",
        referenceNumber: "REF-1042",
        accountId: "000111222",
      },
    });
    expect(txns.map((txn) => txn.currency)).toEqual(["USD", "USD", "EUR"]);
  });

  it("takes the reference from the given function", () => {
    const txns = fromOfx(fixture("xml-v2-checking.ofx"), { source: "bank", reference: (t) => t.referenceNumber });

    expect(txns.map((txn) => txn.reference)).toEqual([undefined, "REF-1042", undefined]);
  });

  it("numbers repeated FITIDs, takes the date for a missing one, and uses only unique FITIDs as references", () => {
    const ids = (name: string) => fromOfx(fixture(name), { source: "bank" }).map(({ id, reference }) => [id, reference]);

    expect(ids("sgml-blank-amount-repeated-fitid.ofx")).toEqual([
      ["301836", undefined],
      ["301836#2", undefined],
      ["0", undefined],
      ["0#2", undefined],
    ]);
    expect(ids("sgml-no-fitid.ofx")).toEqual([
      ["2026-12-03", undefined],
      ["2026-12-03#2", undefined],
      ["2026-12-04", undefined],
    ]);
    expect(ids("sgml-utf8-declared-1252.ofx").at(-1)).toEqual(["202612060771", "202612060771"]);
  });

  it("skips a numbered id that a FITID of the file already has", () => {
    const text = sgml(["X", "X", "X#2", "X"].map((fitId) => transaction(VALID.replace("<FITID>1", `<FITID>${fitId}`))).join("\n"));

    expect(fromOfx(text, { source: "bank" }).map((txn) => txn.id)).toEqual(["X", "X#3", "X#2", "X#4"]);
  });

  it("stays fast on a file full of unclosed tags", () => {
    const start = performance.now();
    expect(() => parseOfx("<STMTRS>".repeat(80_000))).toThrow();
    expect(performance.now() - start).toBeLessThan(1_000);
  });

  it("throws CONFERE_DUPLICATE_ID when the id option gives two transactions the same id", () => {
    const text = sgml([transaction(VALID), transaction(VALID)].join("\n"));

    expect(errorOf(() => fromOfx(text, { source: "bank", id: (t) => t.type })).code).toBe(ErrorCode.DuplicateId);
  });

  it.each<[string, FromOfxOptions]>([
    ["no source", { source: "" }],
    ["a reference that is not a function", { source: "bank", reference: "FITID" as unknown as () => string }],
  ])("throws a TypeError for %s", (_name, options) => {
    expect(() => fromOfx(fixture("sgml-credit-card.ofx"), options)).toThrow(TypeError);
  });
});
