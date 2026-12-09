import { ConfereError, ErrorCode, fromRecords, toMinor } from "confere";

interface PaymentRow {
  readonly id: number;
  readonly amount_cents: number;
  readonly paid_at: string;
  readonly txid: string | null;
  readonly payer?: string;
  readonly currency: string;
}

interface StatementLine {
  readonly line: string;
  readonly valor: string;
  readonly data: string;
}

const payments: PaymentRow[] = [
  { id: 1, amount_cents: 10_000, paid_at: "2026-12-01", txid: "E1", payer: "Ana", currency: "BRL" },
  { id: 2, amount_cents: -2_500, paid_at: "2026-12-02", txid: null, currency: "USD" },
];

const statement: StatementLine[] = [
  { line: "L1", valor: "R$ 1.234,56", data: "2026-12-01" },
  { line: "L2", valor: "-R$ 10,00", data: "2026-12-02" },
];

describe("fromRecords", () => {
  it("maps columns by name and keeps the record in original", () => {
    const txns = fromRecords(
      payments,
      { id: "id", amount: "amount_cents", date: "paid_at", reference: "txid", counterparty: "payer" },
      { source: "internal", currency: "BRL" },
    );

    expect(txns).toEqual([
      {
        id: "1",
        source: "internal",
        amount: 10_000,
        currency: "BRL",
        date: "2026-12-01",
        reference: "E1",
        counterparty: "Ana",
        original: payments[0],
      },
      { id: "2", source: "internal", amount: -2_500, currency: "BRL", date: "2026-12-02", original: payments[1] },
    ]);
    expect(txns[0]?.original).toBe(payments[0]);
  });

  it("leaves out reference and counterparty when they are null or missing", () => {
    const [, second] = fromRecords(
      payments,
      { id: "id", amount: "amount_cents", date: "paid_at", reference: "txid", counterparty: "payer" },
      { source: "internal", currency: "BRL" },
    );

    expect(second).not.toHaveProperty("reference");
    expect(second).not.toHaveProperty("counterparty");
  });

  it("accepts a function per field", () => {
    const txns = fromRecords(
      statement,
      { id: "line", amount: (row) => toMinor(row.valor, "BRL"), date: "data", reference: (row) => `ref-${row.line}` },
      { source: "bank", currency: "BRL" },
    );

    expect(txns.map((txn) => [txn.amount, txn.reference])).toEqual([
      [123_456, "ref-L1"],
      [-1_000, "ref-L2"],
    ]);
  });

  it("takes the currency from the mapping over the options", () => {
    const txns = fromRecords(
      payments,
      { id: "id", amount: "amount_cents", date: "paid_at", currency: "currency" },
      { source: "internal", currency: "BRL" },
    );

    expect(txns.map((txn) => txn.currency)).toEqual(["BRL", "USD"]);
  });

  it("returns an empty list for no records", () => {
    expect(fromRecords<PaymentRow>([], { id: "id", amount: "amount_cents", date: "paid_at" }, { source: "x", currency: "BRL" })).toEqual(
      [],
    );
  });

  it("validates the transactions, naming the bad one", () => {
    const rows = [{ ...statement[0], data: "01/12/2026" }] as StatementLine[];

    expect(() =>
      fromRecords(rows, { id: "line", amount: () => 100, date: "data" }, { source: "bank", currency: "BRL" }),
    ).toThrow(expect.objectContaining({ code: ErrorCode.InvalidDate, message: expect.stringContaining('txn "L1"') }));
  });

  it("finds repeated ids within the source", () => {
    const rows = [statement[0], statement[0]] as StatementLine[];

    expect(() =>
      fromRecords(rows, { id: "line", amount: () => 100, date: "data" }, { source: "bank", currency: "BRL" }),
    ).toThrow(expect.objectContaining({ code: ErrorCode.DuplicateId }));
  });

  it("throws a TypeError when there is no currency anywhere", () => {
    expect(() => fromRecords(payments, { id: "id", amount: "amount_cents", date: "paid_at" }, { source: "internal" })).toThrow(
      "fromRecords: no currency.",
    );
  });

  it.each(["", undefined])("throws a TypeError for source %p", (source) => {
    const options = { source, currency: "BRL" } as unknown as { source: string };

    expect(() => fromRecords(payments, { id: "id", amount: "amount_cents", date: "paid_at" }, options)).toThrow(TypeError);
  });

  describe("types", () => {
    it("rejects a column that does not exist, at compile time", () => {
      const convert = () =>
        fromRecords(
          payments,
          {
            id: "id",
            // @ts-expect-error: "valor_centavos" is not a column of PaymentRow.
            amount: "valor_centavos",
            date: "paid_at",
          },
          { source: "x", currency: "BRL" },
        );

      expect(convert).toThrow(ConfereError);
    });

    it("rejects a column with the wrong type, at compile time", () => {
      const convert = () =>
        fromRecords(
          payments,
          {
            id: "id",
            // @ts-expect-error: "paid_at" holds text, not an amount.
            amount: "paid_at",
            date: "paid_at",
          },
          { source: "x", currency: "BRL" },
        );

      expect(convert).toThrow(ConfereError);
    });

    it("types original as the row", () => {
      const [txn] = fromRecords(payments, { id: "id", amount: "amount_cents", date: "paid_at" }, { source: "x", currency: "BRL" });
      const paidAt: string | undefined = txn?.original?.paid_at;

      expect(paidAt).toBe("2026-12-01");
    });
  });
});

describe("fromRecords with a missing id", () => {
  it.each([undefined, null])("rejects an id of %p instead of writing it as text", (id) => {
    const rows = [{ id, amount: 1000, date: "2026-12-01" }] as unknown as { id: string; amount: number; date: string }[];

    expect(() => fromRecords(rows, { id: "id", amount: "amount", date: "date" }, { source: "ledger", currency: "BRL" })).toThrow(
      expect.objectContaining({ code: ErrorCode.InvalidTxn }),
    );
  });
});
