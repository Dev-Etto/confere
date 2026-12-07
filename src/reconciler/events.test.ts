import { AmountDateRule, Reconciler, ReconcilerEvent, ReconcilerStage, ReferenceRule } from "confere";
import type { Break, Match, ReconcilerProgress, Txn } from "confere";

const txn = (source: string, id: string, amount: number, date: string, reference?: string): Txn => ({
  id,
  source,
  amount,
  currency: "BRL",
  date,
  ...(reference === undefined ? {} : { reference }),
});

const left = [
  txn("ledger", "pay_1", 5_000, "2026-12-01", "E1"),
  txn("ledger", "pay_2", 5_000, "2026-12-01", "E1"),
  txn("ledger", "pay_3", 7_000, "2026-12-02"),
  txn("ledger", "pay_4", 2_000, "2026-12-04"),
];

const right = [
  txn("bank", "stmt_1", 5_000, "2026-12-01", "E1"),
  txn("bank", "stmt_3", 7_000, "2026-12-03"),
  txn("bank", "stmt_9", 9_900, "2026-12-05"),
];

const newReconciler = () => new Reconciler({ rules: [new ReferenceRule(), new AmountDateRule({ toleranceDays: 1 })] });

type Seen =
  | readonly ["match", Match]
  | readonly ["break", Break]
  | readonly ["progress", ReconcilerProgress];

function record(reconciler: Reconciler): Seen[] {
  const seen: Seen[] = [];
  reconciler.on(ReconcilerEvent.Match, (match) => seen.push(["match", match]));
  reconciler.on(ReconcilerEvent.Break, (brk) => seen.push(["break", brk]));
  reconciler.on(ReconcilerEvent.Progress, (progress) => seen.push(["progress", progress]));
  return seen;
}

const progressOf = (seen: readonly Seen[]) =>
  seen.flatMap((event) => (event[0] === "progress" ? [event[1]] : []));

describe("Reconciler events", () => {
  it("names the events and the stages", () => {
    expect(ReconcilerEvent).toEqual({ Match: "match", Break: "break", Progress: "progress" });
    expect(ReconcilerStage).toEqual({ Dedupe: "dedupe", Rule: "rule", Classify: "classify" });
  });

  it("emits every match and break of the report, once each", () => {
    const reconciler = newReconciler();
    const seen = record(reconciler);
    const report = reconciler.run(left, right);

    const matches = seen.flatMap((event) => (event[0] === "match" ? [event[1]] : []));
    const breaks = seen.flatMap((event) => (event[0] === "break" ? [event[1]] : []));

    expect(matches).toEqual(report.matches);
    expect(new Set(breaks)).toEqual(new Set(report.breaks));
    expect(breaks).toHaveLength(report.breaks.length);
  });

  it("emits progress once per stage, after the stage's matches and breaks", () => {
    const reconciler = newReconciler();
    const seen = record(reconciler);
    reconciler.run(left, right);

    expect(seen.map(([name]) => name)).toEqual([
      "break",
      "progress",
      "match",
      "progress",
      "match",
      "progress",
      "break",
      "break",
      "progress",
    ]);
    expect(progressOf(seen)).toEqual([
      { stage: ReconcilerStage.Dedupe, completed: 1, total: 4, matches: 0, breaks: 1 },
      { stage: ReconcilerStage.Rule, rule: "reference", completed: 2, total: 4, matches: 1, breaks: 1 },
      { stage: ReconcilerStage.Rule, rule: "amount-date", completed: 3, total: 4, matches: 2, breaks: 1 },
      { stage: ReconcilerStage.Classify, completed: 4, total: 4, matches: 2, breaks: 3 },
    ]);
  });

  it("ends with the totals of the report", () => {
    const reconciler = newReconciler();
    const seen = record(reconciler);
    const report = reconciler.run(left, right);

    expect(progressOf(seen).at(-1)).toMatchObject({
      matches: report.summary.matches,
      breaks: report.summary.breaks,
    });
  });

  it("gives the same report with or without listeners", () => {
    const listened = newReconciler();
    record(listened);

    expect(listened.run(left, right)).toEqual(newReconciler().run(left, right));
  });

  describe("when a listener throws", () => {
    const failure = new Error("listener failed");

    it("stops the run with the listener's error", () => {
      const reconciler = newReconciler();
      reconciler.once(ReconcilerEvent.Match, () => {
        throw failure;
      });

      expect(() => reconciler.run(left, right)).toThrow(failure);
    });

    it("leaves the reconciler ready: the next run gives the full report and counts from zero", () => {
      const reconciler = newReconciler();
      reconciler.once(ReconcilerEvent.Break, () => {
        throw failure;
      });
      expect(() => reconciler.run(left, right)).toThrow(failure);

      const seen = record(reconciler);
      const report = reconciler.run(left, right);

      expect(report).toEqual(newReconciler().run(left, right));
      expect(progressOf(seen)[0]).toMatchObject({ completed: 1, matches: 0, breaks: 1 });
    });

    it("has already counted the stage when its progress listener runs", () => {
      const reconciler = newReconciler();
      const counted: number[] = [];
      reconciler.on(ReconcilerEvent.Progress, (progress) => {
        counted.push(progress.breaks);
        throw failure;
      });

      expect(() => reconciler.run(left, right)).toThrow(failure);
      expect(counted).toEqual([1]);
    });
  });
});
