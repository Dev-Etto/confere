import fc from "fast-check";
import { AmountDateRule, calendars, DuplicateField, explain, PayoutRule, Reconciler, ReferenceRule } from "confere";
import type { Report, Txn } from "confere";

const MAX_SIDE_LENGTH = 30;
const NUM_RUNS = 300;
const AMOUNT_STEP = 100;

const duplicates = { fields: [DuplicateField.Amount, DuplicateField.Date, DuplicateField.Counterparty] };

const reconcilers = [
  {
    name: "reference and amount-date rules",
    reconciler: new Reconciler({ rules: [new ReferenceRule(), new AmountDateRule({ toleranceDays: 1 })], duplicates }),
  },
  {
    name: "payout rule",
    reconciler: new Reconciler({
      rules: [
        new PayoutRule({
          payoutId: { left: (txn) => txn.counterparty, right: (txn) => txn.reference },
          settlement: { calendar: calendars.br(), days: 1 },
          toleranceDays: 1,
          fee: { percent: 2 },
        }),
        new AmountDateRule(),
      ],
      duplicates,
    }),
  },
];

const fieldsArbitrary = fc.record({
  amount: fc.integer({ min: -3, max: 3 }).map((units) => units * AMOUNT_STEP),
  currency: fc.constantFrom("BRL", "USD"),
  date: fc.constantFrom("2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"),
  reference: fc.option(fc.constantFrom("E1", "E2", "E3"), { nil: undefined }),
  counterparty: fc.option(fc.constantFrom("Ana", "Bia"), { nil: undefined }),
});

type Fields = typeof fieldsArbitrary extends fc.Arbitrary<infer T> ? T : never;

const toTxn = (source: string, id: string, { reference, counterparty, ...rest }: Fields): Txn => ({
  id,
  source,
  ...rest,
  ...(reference === undefined ? {} : { reference }),
  ...(counterparty === undefined ? {} : { counterparty }),
});

const sideArbitrary = (source: string) =>
  fc
    .array(fieldsArbitrary, { maxLength: MAX_SIDE_LENGTH })
    .map((list) => list.map((fields, index) => toTxn(source, `${source}_${index}`, fields)));

const permutationOf = <T>(list: readonly T[]) =>
  fc.shuffledSubarray([...list], { minLength: list.length, maxLength: list.length });

const sidesArbitrary = fc.tuple(sideArbitrary("ledger"), sideArbitrary("bank"));

const shuffledSidesArbitrary = sidesArbitrary.chain(([left, right]) =>
  fc.tuple(fc.constant(left), fc.constant(right), permutationOf(left), permutationOf(right)),
);

const placedIn = (report: Report<unknown, unknown>) =>
  [...report.matches, ...report.breaks].flatMap((group) => [...group.left, ...group.right]);

const totalsPerCurrency = (txns: readonly Txn<unknown>[]) =>
  txns.reduce<Record<string, number>>(
    (totals, txn) => ({ ...totals, [txn.currency]: (totals[txn.currency] ?? 0) + Math.abs(txn.amount) }),
    {},
  );

const withoutZeros = (totals: Record<string, number>) =>
  Object.fromEntries(Object.entries(totals).filter(([, amount]) => amount !== 0));

const addTotals = (a: Record<string, number>, b: Record<string, number>) =>
  Object.entries(b).reduce((sum, [currency, amount]) => ({ ...sum, [currency]: (sum[currency] ?? 0) + amount }), a);

describe.each(reconcilers)("Reconciler properties with $name", ({ reconciler }) => {
  it("gives the same report for any order of the input", () => {
    fc.assert(
      fc.property(shuffledSidesArbitrary, ([left, right, shuffledLeft, shuffledRight]) => {
        expect(reconciler.run(shuffledLeft, shuffledRight)).toEqual(reconciler.run(left, right));
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("places every transaction exactly once: none lost, none repeated", () => {
    fc.assert(
      fc.property(sidesArbitrary, ([left, right]) => {
        const input = [...left, ...right];
        const placed = placedIn(reconciler.run(left, right));
        const distinct = new Set(placed);

        expect(placed).toHaveLength(input.length);
        expect(distinct.size).toBe(input.length);
        expect(input.every((txn) => distinct.has(txn))).toBe(true);
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("adds up per currency: matched + unexplained = input total", () => {
    fc.assert(
      fc.property(sidesArbitrary, ([left, right]) => {
        const report = reconciler.run(left, right);
        const matched = totalsPerCurrency(report.matches.flatMap((match) => [...match.left, ...match.right]));

        expect(withoutZeros(addTotals(matched, report.summary.unexplained))).toEqual(
          withoutZeros(totalsPerCurrency([...left, ...right])),
        );
      }),
      { numRuns: NUM_RUNS },
    );
  });

  it("explains every input transaction as the one placed in the report", () => {
    fc.assert(
      fc.property(sidesArbitrary, ([left, right]) => {
        const report = reconciler.run(left, right);

        for (const txn of [...left, ...right]) {
          expect(explain(report, txn)?.txn).toBe(txn);
        }
      }),
      { numRuns: NUM_RUNS },
    );
  });
});
