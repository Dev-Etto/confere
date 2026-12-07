import { AmountDateRule, BreakType, confere, defaultRules, DuplicateField, Reconciler, ReferenceRule } from "confere";
import type { Txn } from "confere";

const txn = (source: string, id: string, date: string, extra: Partial<Txn> = {}): Txn => ({
  id,
  source,
  amount: 10_000,
  currency: "BRL",
  date,
  ...extra,
});

const ledger = [txn("ledger", "pay_1", "2026-12-01", { reference: "e1" }), txn("ledger", "pay_2", "2026-12-03")];
const bank = [txn("bank", "stmt_1", "2026-12-02", { reference: "E1 " }), txn("bank", "stmt_2", "2026-12-04")];

describe("defaultRules", () => {
  it("runs by reference first, then by amount and date on the same day", () => {
    const [reference, amountDate, ...rest] = defaultRules();

    expect(reference).toBeInstanceOf(ReferenceRule);
    expect(amountDate).toBeInstanceOf(AmountDateRule);
    expect(rest).toEqual([]);
    expect((reference as ReferenceRule).normalize).toBe(false);
    expect((amountDate as AmountDateRule).toleranceDays).toBe(0);
  });

  it("passes the options on to the rules", () => {
    const [reference, amountDate] = defaultRules({ toleranceDays: 2, normalizeReferences: true });

    expect((reference as ReferenceRule).normalize).toBe(true);
    expect((amountDate as AmountDateRule).toleranceDays).toBe(2);
  });

  it("returns new rules on every call", () => {
    expect(defaultRules()[0]).not.toBe(defaultRules()[0]);
  });
});

describe("confere", () => {
  it("gives the same report as a Reconciler with the default rules", () => {
    const options = { toleranceDays: 1, normalizeReferences: true };

    expect(confere(ledger, bank, options)).toEqual(
      new Reconciler({ rules: defaultRules(options) }).run(ledger, bank),
    );
  });

  it("matches only on the same day and by exact reference by default", () => {
    const report = confere(ledger, bank);

    expect(report.matches).toEqual([]);
    expect(report.summary.breaksByType[BreakType.MissingExternal]).toBe(2);
  });

  it("uses the options", () => {
    const report = confere(ledger, bank, { toleranceDays: 1, normalizeReferences: true });

    expect(report.matches.map((match) => match.rule)).toEqual(["reference", "amount-date"]);
  });

  it("finds duplicates by the configured fields", () => {
    const copies = [
      txn("ledger", "pay_1", "2026-12-01", { counterparty: "Ana" }),
      txn("ledger", "pay_2", "2026-12-01", { counterparty: "Ana" }),
    ];
    const report = confere(copies, [], {
      duplicates: { fields: [DuplicateField.Amount, DuplicateField.Date, DuplicateField.Counterparty] },
    });

    expect(report.summary.breaksByType[BreakType.Duplicate]).toBe(1);
  });

  it("throws a TypeError for an invalid option", () => {
    expect(() => confere(ledger, bank, { toleranceDays: -1 })).toThrow(TypeError);
  });
});
