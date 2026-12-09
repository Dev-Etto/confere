import { BreakType, DuplicateField } from "confere";
import type { DuplicateOptions, Txn } from "confere";
import { dedupe, duplicateBreaks } from "./dedupe.js";

interface Fields {
  readonly reference?: string;
  readonly counterparty?: string;
  readonly amount?: number;
  readonly date?: string;
  readonly source?: string;
}

const txn = (id: string, fields: Fields = {}): Txn => ({
  id,
  source: fields.source ?? "ledger",
  amount: fields.amount ?? 1000,
  currency: "BRL",
  date: fields.date ?? "2026-12-03",
  ...(fields.reference === undefined ? {} : { reference: fields.reference }),
  ...(fields.counterparty === undefined ? {} : { counterparty: fields.counterparty }),
});

const ids = (list: readonly Txn[]) => list.map((t) => t.id);
const byCombination: DuplicateOptions = {
  fields: [DuplicateField.Amount, DuplicateField.Date, DuplicateField.Counterparty],
};

describe("dedupe", () => {
  describe("by reference", () => {
    it("does not treat installments or a refund with the same reference as copies", () => {
      const result = dedupe([
        txn("inst_1", { reference: "INV-1", amount: 500, date: "2026-12-01" }),
        txn("inst_2", { reference: "INV-1", amount: 500, date: "2027-01-01" }),
        txn("refund", { reference: "INV-1", amount: -500, date: "2027-01-05" }),
      ]);

      expect(ids(result.unique)).toEqual(["inst_1", "inst_2", "refund"]);
      expect(result.duplicates).toEqual([]);
    });

    it("keeps the first occurrence and reports each later copy", () => {
      const result = dedupe([
        txn("pay_1", { reference: "E1" }),
        txn("pay_2", { reference: "E2" }),
        txn("pay_3", { reference: "E1" }),
        txn("pay_4", { reference: "E1" }),
      ]);

      expect(ids(result.unique)).toEqual(["pay_1", "pay_2"]);
      expect(result.duplicates.map((d) => [d.txn.id, d.original.id])).toEqual([
        ["pay_3", "pay_1"],
        ["pay_4", "pay_1"],
      ]);
      expect(result.duplicates[0]?.reason).toBe(
        'same reference "E1" as txn "pay_1" in source "ledger"; the first occurrence goes on to matching',
      );
    });

    it("only compares transactions of the same source", () => {
      const result = dedupe([txn("pay_1", { reference: "E1" }), txn("pay_2", { reference: "E1", source: "psp" })]);

      expect(result.duplicates).toEqual([]);
    });

    it("does not treat the same reference in another currency as a duplicate", () => {
      const result = dedupe([txn("pay_1", { reference: "E1" }), { ...txn("pay_2", { reference: "E1" }), currency: "USD" }]);

      expect(result.duplicates).toEqual([]);
    });

    it("treats an empty reference as no reference", () => {
      const result = dedupe([txn("pay_1", { reference: "" }), txn("pay_2", { reference: "" })]);

      expect(result.duplicates).toEqual([]);
    });

    it("does not compare fields when the references differ", () => {
      const result = dedupe(
        [txn("pay_1", { reference: "E1", counterparty: "Ana" }), txn("pay_2", { reference: "E2", counterparty: "Ana" })],
        byCombination,
      );

      expect(result.duplicates).toEqual([]);
    });
  });

  describe("by field combination", () => {
    it("is off by default: transactions without a reference are never duplicates", () => {
      const result = dedupe([txn("pay_1", { counterparty: "Ana" }), txn("pay_2", { counterparty: "Ana" })]);

      expect(result.duplicates).toEqual([]);
    });

    it("reports a transaction with the same amount, date and counterparty", () => {
      const result = dedupe(
        [txn("pay_1", { counterparty: "Ana" }), txn("pay_2", { counterparty: "Ana" })],
        byCombination,
      );

      expect(ids(result.unique)).toEqual(["pay_1"]);
      expect(result.duplicates[0]?.reason).toBe(
        'same amount, date, counterparty as txn "pay_1" in source "ledger"; the first occurrence goes on to matching',
      );
    });

    it.each([
      ["amount", { amount: 2000, counterparty: "Ana" }],
      ["date", { date: "2026-12-04", counterparty: "Ana" }],
      ["counterparty", { counterparty: "Bia" }],
    ])("does not report when the %s differs", (_field, fields) => {
      const result = dedupe([txn("pay_1", { counterparty: "Ana" }), txn("pay_2", fields)], byCombination);

      expect(result.duplicates).toEqual([]);
    });

    it("never reports a transaction missing one of the fields", () => {
      const result = dedupe([txn("pay_1"), txn("pay_2")], byCombination);

      expect(result.duplicates).toEqual([]);
    });

    it("treats an empty counterparty, as an empty CSV cell gives, as no counterparty", () => {
      const result = dedupe([txn("pay_1", { counterparty: "" }), txn("pay_2", { counterparty: "" })], byCombination);

      expect(result.duplicates).toEqual([]);
    });

    it("uses only the configured fields, in a fixed order", () => {
      const result = dedupe([txn("pay_1", { counterparty: "Ana" }), txn("pay_2", { counterparty: "Bia" })], {
        fields: [DuplicateField.Date, DuplicateField.Amount],
      });

      expect(result.duplicates[0]?.reason).toContain("same amount, date as");
    });

    it.each([["amount", "sideways"], "amount", null])("throws a TypeError for fields %p", (fields) => {
      const options = { fields } as unknown as DuplicateOptions;

      expect(() => dedupe([], options)).toThrow(TypeError);
    });
  });

  it("does not mutate the input", () => {
    const input = [txn("pay_1", { reference: "E1" }), txn("pay_2", { reference: "E1" })];
    const snapshot = structuredClone(input);

    dedupe(input);

    expect(input).toEqual(snapshot);
  });
});

describe("duplicateBreaks", () => {
  it("creates one duplicate break per extra copy, on its own side", () => {
    const left = dedupe([txn("pay_1", { reference: "E1" }), txn("pay_2", { reference: "E1" })]).duplicates;
    const right = dedupe([
      txn("stmt_1", { reference: "X", source: "bank" }),
      txn("stmt_2", { reference: "X", source: "bank" }),
    ]).duplicates;

    expect(duplicateBreaks(left, right)).toEqual([
      { type: BreakType.Duplicate, left: [txn("pay_2", { reference: "E1" })], right: [], reason: left[0]?.reason },
      {
        type: BreakType.Duplicate,
        left: [],
        right: [txn("stmt_2", { reference: "X", source: "bank" })],
        reason: right[0]?.reason,
      },
    ]);
  });
});
