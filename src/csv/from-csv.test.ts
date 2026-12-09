import { ConfereError, ErrorCode, Reconciler, ReferenceRule } from "confere";
import { toMinor } from "confere/br";
import { toMinor as toAnyMinor } from "confere";
import { fromCsv } from "confere/csv";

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

const brazilianDate = (text: string) => text.split("/").reverse().join("-");

const BRAZILIAN_STATEMENT = [
  "Banco Exemplo S.A.",
  "Agência: 0001;Conta: 12345-6",
  "Data;Histórico;Documento;Valor",
  "01/12/2026;PIX RECEBIDO - ANA;E0001;1.234,56",
  '02/12/2026;"TARIFA; PACOTE";T0001;-12,90',
  "",
].join("\r\n");

const AMERICAN_EXPORT = [
  "id,created,amount,currency,description",
  'ch_1,2026-12-01,"1,234.56",USD,"Order #1, gift"',
  "ch_2,2026-12-02,12.90,USD,Refund",
].join("\n");

describe("fromCsv", () => {
  it("reads a Brazilian CSV: semicolon, decimal comma and DD/MM/YYYY dates, in Latin-1", () => {
    const bytes = new Uint8Array(Buffer.from(BRAZILIAN_STATEMENT, "latin1"));
    const txns = fromCsv(
      bytes,
      {
        id: "Documento",
        amount: (row) => toMinor(row.Valor ?? ""),
        date: (row) => brazilianDate(row.Data ?? ""),
        counterparty: "Histórico",
      },
      { source: "bank", currency: "BRL", encoding: "latin1", skipLines: 2 },
    );

    expect(txns).toEqual([
      {
        id: "E0001",
        source: "bank",
        amount: 123456,
        currency: "BRL",
        date: "2026-12-01",
        counterparty: "PIX RECEBIDO - ANA",
        original: { Data: "01/12/2026", Histórico: "PIX RECEBIDO - ANA", Documento: "E0001", Valor: "1.234,56" },
      },
      {
        id: "T0001",
        source: "bank",
        amount: -1290,
        currency: "BRL",
        date: "2026-12-02",
        counterparty: "TARIFA; PACOTE",
        original: { Data: "02/12/2026", Histórico: "TARIFA; PACOTE", Documento: "T0001", Valor: "-12,90" },
      },
    ]);
  });

  it("reads an American CSV: comma, decimal point and a currency column", () => {
    type Column = "id" | "created" | "amount" | "currency" | "description";
    const txns = fromCsv<Column>(
      AMERICAN_EXPORT,
      {
        id: "id",
        amount: (row) => toAnyMinor(row.amount, row.currency, { locale: "en-US" }),
        date: "created",
        currency: "currency",
        reference: "description",
      },
      { source: "psp" },
    );

    expect(txns.map(({ id, amount, currency, date, reference }) => ({ id, amount, currency, date, reference }))).toEqual([
      { id: "ch_1", amount: 123456, currency: "USD", date: "2026-12-01", reference: "Order #1, gift" },
      { id: "ch_2", amount: 1290, currency: "USD", date: "2026-12-02", reference: "Refund" },
    ]);
  });

  it("gives transactions ready to reconcile", () => {
    const ledger = fromCsv("id,txid,cents,day\np1,E0001,123456,2026-12-01\n", {
      id: "id",
      amount: (row) => Number(row.cents),
      date: "day",
      reference: "txid",
    }, { source: "ledger", currency: "BRL" });
    const bank = fromCsv(BRAZILIAN_STATEMENT, {
      id: "Documento",
      amount: (row) => toMinor(row.Valor ?? ""),
      date: (row) => brazilianDate(row.Data ?? ""),
      reference: "Documento",
    }, { source: "bank", currency: "BRL", skipLines: 2 });

    const report = new Reconciler({ rules: [new ReferenceRule()] }).run(ledger, bank);

    expect(report.summary.matches).toBe(1);
  });

  it("rethrows a ConfereError of the mapping with the line of the file", () => {
    const csv = "Data;Valor\n01/12/2026;10,00\n02/12/2026;abc\n";
    const error = errorOf(() =>
      fromCsv(csv, { id: "Data", amount: (row) => toMinor(row.Valor ?? ""), date: "Data" }, { source: "bank", currency: "BRL" }),
    );

    expect(error.code).toBe(ErrorCode.InvalidMoneyText);
    expect(error.detail).toMatch(/^line 3: /);
    expect(error.cause).toBeInstanceOf(ConfereError);
  });

  it("wraps any other error of the mapping as CONFERE_INVALID_CSV with the line", () => {
    const failure = new RangeError("no date");
    const throwing = () => {
      throw failure;
    };
    const error = errorOf(() =>
      fromCsv("id\n1\n", { id: "id", amount: () => 1, date: throwing }, { source: "bank", currency: "BRL" }),
    );

    expect(error.code).toBe(ErrorCode.InvalidCsv);
    expect(error.detail).toBe("line 2: no date");
    expect(error.cause).toBe(failure);
  });

  it("wraps a thrown value that is not an Error", () => {
    const throwing = () => {
      throw "boom";
    };
    const error = errorOf(() =>
      fromCsv("id\n1\n", { id: "id", amount: throwing, date: () => "2026-12-01" }, { source: "bank", currency: "BRL" }),
    );

    expect(error.detail).toBe("line 2: boom");
  });

  it("validates the transactions like fromRecords", () => {
    const error = errorOf(() =>
      fromCsv("id,date\n1,01/12/2026\n", { id: "id", amount: () => 1, date: "date" }, { source: "bank", currency: "BRL" }),
    );

    expect(error.code).toBe(ErrorCode.InvalidDate);
  });

  it("throws a TypeError without a source", () => {
    expect(() => fromCsv("id\n1\n", { id: "id", amount: () => 1, date: () => "2026-12-01" }, { source: "", currency: "BRL" })).toThrow(
      TypeError,
    );
  });
});

describe("fromCsv mapping", () => {
  it("throws CONFERE_INVALID_CSV, listing the columns, when the mapping names a column the file does not have", () => {
    const error = errorOf(() =>
      fromCsv("id;nosso numero;valor\n1;123;10,00\n", { id: "id", amount: () => 1000, date: () => "2026-12-01", reference: "nosso_numero" }, {
        source: "bank",
        currency: "BRL",
      }),
    );

    expect(error.code).toBe(ErrorCode.InvalidCsv);
    expect(error.detail).toBe(
      'the mapping reads reference from the column "nosso_numero", but the CSV has no such column. Its columns are: "id", "nosso numero", "valor".',
    );
  });
});
