import { Rule } from "../index.js";
import type { Match, Rejection, RuleResult, Txn } from "../index.js";
import { applyRules } from "./apply-rules.js";

/**
 * Example rule for the tests: matches 1:1 by a key, consuming the first
 * right-side transaction with the same key. Indexes one side in a Map and
 * walks the other once (O(n)).
 */
abstract class KeyRule extends Rule {
  protected abstract key(txn: Txn<unknown>): string | undefined;

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const byKey = new Map<string, Txn<TRight>>();
    for (const txn of right) {
      this.indexOnce(byKey, txn);
    }

    const matches: Match<TLeft, TRight>[] = [];
    const rejections: Rejection[] = [];
    const restLeft: Txn<TLeft>[] = [];
    const used = new Set<Txn<TRight>>();

    for (const txn of left) {
      const candidate = this.candidateFor(byKey, txn, used);
      if (candidate === undefined) {
        restLeft.push(txn);
        rejections.push({ rule: this.name, txn: { source: txn.source, id: txn.id }, reason: "no candidate" });
        continue;
      }

      used.add(candidate);
      matches.push({ left: [txn], right: [candidate], rule: this.name, reason: `same ${this.name}` });
    }

    return { matches, breaks: [], rejections, left: restLeft, right: right.filter((txn) => !used.has(txn)) };
  }

  private indexOnce<T>(byKey: Map<string, Txn<T>>, txn: Txn<T>): void {
    const key = this.key(txn);
    if (key === undefined || byKey.has(key)) {
      return;
    }
    byKey.set(key, txn);
  }

  private candidateFor<T>(byKey: Map<string, Txn<T>>, txn: Txn<unknown>, used: Set<Txn<T>>): Txn<T> | undefined {
    const key = this.key(txn);
    const candidate = key === undefined ? undefined : byKey.get(key);
    return candidate !== undefined && !used.has(candidate) ? candidate : undefined;
  }
}

class ReferenceKeyRule extends KeyRule {
  readonly name = "reference";

  protected key(txn: Txn<unknown>): string | undefined {
    return txn.reference;
  }
}

class AmountKeyRule extends KeyRule {
  readonly name = "amount";

  protected key(txn: Txn<unknown>): string {
    return `${txn.currency}:${txn.amount}`;
  }
}

const txn = (source: string, id: string, amount: number, reference?: string): Txn => ({
  id,
  source,
  amount,
  currency: "BRL",
  date: "2026-12-03",
  ...(reference === undefined ? {} : { reference }),
});

const left = [txn("ledger", "pay_1", 1000, "E1"), txn("ledger", "pay_2", 2000), txn("ledger", "pay_3", 3000)];
const right = [txn("bank", "stmt_1", 1000, "E1"), txn("bank", "stmt_2", 2000), txn("bank", "stmt_9", 9000)];

describe("Rule", () => {
  it("can be extended by a custom rule", () => {
    const rule = new ReferenceKeyRule();

    expect(rule).toBeInstanceOf(Rule);
    expect(rule.name).toBe("reference");
  });
});

describe("applyRules", () => {
  it("returns the input untouched when there are no rules", () => {
    expect(applyRules([], left, right)).toEqual({ matches: [], breaks: [], rejections: [], left, right });
  });

  it("runs the rules in order, each one receiving only what the previous left", () => {
    const result = applyRules([new ReferenceKeyRule(), new AmountKeyRule()], left, right);

    expect(result.matches.map((match) => [match.rule, match.left[0]?.id, match.right[0]?.id])).toEqual([
      ["reference", "pay_1", "stmt_1"],
      ["amount", "pay_2", "stmt_2"],
    ]);
    expect(result.left.map((t) => t.id)).toEqual(["pay_3"]);
    expect(result.right.map((t) => t.id)).toEqual(["stmt_9"]);
  });

  it("accumulates the rejections of every rule, tagged with the rule name", () => {
    const result = applyRules([new ReferenceKeyRule(), new AmountKeyRule()], left, right);

    expect(result.rejections).toEqual([
      { rule: "reference", txn: { source: "ledger", id: "pay_2" }, reason: "no candidate" },
      { rule: "reference", txn: { source: "ledger", id: "pay_3" }, reason: "no candidate" },
      { rule: "amount", txn: { source: "ledger", id: "pay_3" }, reason: "no candidate" },
    ]);
  });

  it("keeps every transaction in exactly one place", () => {
    const result = applyRules([new ReferenceKeyRule(), new AmountKeyRule()], left, right);
    const placed = [
      ...result.matches.flatMap((match) => [...match.left, ...match.right]),
      ...result.breaks.flatMap((brk) => [...brk.left, ...brk.right]),
      ...result.left,
      ...result.right,
    ];

    expect(placed).toHaveLength(left.length + right.length);
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("is deterministic and does not mutate the input", () => {
    const leftCopy = structuredClone(left);
    const rules = [new ReferenceKeyRule(), new AmountKeyRule()];

    expect(applyRules(rules, left, right)).toEqual(applyRules(rules, left, right));
    expect(left).toEqual(leftCopy);
  });
});
