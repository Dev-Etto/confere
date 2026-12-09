import { BreakType, explain, Reconciler, Rule, RuleOutcome } from "confere";
import type { RuleResult, Txn } from "confere";
import { ledger, statement } from "confere/testing";

/** Matches transactions with the same id on both sides, written with RuleOutcome as the docs show. */
class SameIdRule extends Rule {
  readonly name = "same-id";

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    const byId = new Map(right.map((txn) => [txn.id.replace("bank", "ledger"), txn]));

    for (const txn of left) {
      const other = byId.get(txn.id);
      if (other === undefined) {
        outcome.reject(txn, "no transaction with the same id on the other side", right[0]);
        continue;
      }

      if (other.amount !== txn.amount) {
        outcome.diverge(BreakType.AmountMismatch, [txn], [other], "same id, another amount");
        continue;
      }

      outcome.match([txn], [other], "same id", { amount: 0, reason: "none" });
    }

    return outcome.result(left, right);
  }
}

describe("RuleOutcome", () => {
  const left = ledger([1000, 2000, 3000]);
  const right = statement([1000, 2500]);

  it("records matches, breaks and rejections, and passes the rest on in input order", () => {
    const result = new SameIdRule().match(left, right);

    expect(result.matches).toEqual([
      { left: [left[0]], right: [right[0]], rule: "same-id", reason: "same id", explainedDifference: { amount: 0, reason: "none" } },
    ]);
    expect(result.breaks).toEqual([
      { type: BreakType.AmountMismatch, left: [left[1]], right: [right[1]], reason: "same id, another amount" },
    ]);
    expect(result.rejections).toEqual([
      {
        rule: "same-id",
        txn: { source: "ledger", id: left[2]?.id },
        reason: "no transaction with the same id on the other side",
        candidate: { source: "bank", id: right[0]?.id },
      },
    ]);
    expect(result.left).toEqual([left[2]]);
    expect(result.right).toEqual([]);
  });

  it("knows which transactions were placed", () => {
    const outcome = new RuleOutcome("same-id");
    outcome.consume([left[0] as Txn], []);

    expect(outcome.isPlaced(left[0] as Txn)).toBe(true);
    expect(outcome.isPlaced(left[1] as Txn)).toBe(false);
  });

  it("leaves out the match difference and the candidate when there are none", () => {
    const outcome = new RuleOutcome("same-id");
    outcome.match([left[0] as Txn], [right[0] as Txn], "same id");
    outcome.reject(left[1] as Txn, "not found");

    expect(outcome.matches[0]).not.toHaveProperty("explainedDifference");
    expect(outcome.rejections[0]).not.toHaveProperty("candidate");
  });

  it("runs in a Reconciler, with its rejections in explain()", () => {
    const report = new Reconciler({ rules: [new SameIdRule()] }).run(left, right);

    expect(report).toHaveMatched(left[0]?.id ?? "", right[0]?.id);
    expect(explain(report, left[2]?.id ?? "")?.text).toContain("same-id: near miss with");
  });
});
