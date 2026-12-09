# Writing your own rule ("Escrevendo sua própria regra")

The built-in rules match by reference, by amount and date, with fees and by payout. When your data has another strong signal, write a rule for it. This recipe matches outgoing payments (rent, utility bills, suppliers) by **counterparty and amount**, for a bank statement that carries no id your system knows.

Example: [`examples/custom-rule`](../../examples/custom-rule), with the rule in [`counterparty-rule.ts`](../../examples/custom-rule/counterparty-rule.ts).

## The contract

A rule extends `Rule`, has a `name` and implements `match(left, right)`. The `Reconciler` runs the rules in order, and each one receives only what the previous ones left. A rule must be:

- **deterministic**: same input, same output, in the same order. No `Math.random()`, no `Date.now()`.
- **pure**: no state between calls, and it never mutates the lists or the transactions.
- **honest**: when more than one candidate fits, it reports an `ambiguous` break instead of picking one.
- **conservative**: every transaction it receives ends up in exactly one of `matches`, `breaks`, `left` or `right`. The `Reconciler` checks this after every rule and throws [`CONFERE_RULE_CONTRACT`](../errors.md#confere_rule_contract) when a transaction is lost or placed twice.

It should also return a `Rejection` for each transaction it looked at and did not match, so `explain()` can say why.

## The rule

Names come written in different ways on each side (`Energia Luz S.A.` and `ENERGIA LUZ SA`), so the rule compares them normalized:

```ts
export function normalizeName(name: string): string {
  return name.normalize("NFD").replace(ACCENTS, "").replace(PUNCTUATION, "").replace(SPACES, " ").trim().toUpperCase();
}
```

`match` indexes both sides in one `Map` by `currency:name:amount`, never comparing all against all, then resolves each group. [`RuleOutcome`](https://dev-etto.github.io/confere/classes/confere.RuleOutcome.html) records what the rule decides and passes on, in input order, every transaction it did not place, so the rule keeps its contract without bookkeeping:

```ts
export class CounterpartyRule extends Rule {
  readonly name = "counterparty";

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const groups = new Map<string, Group<TLeft, TRight>>();
    for (const txn of left) {
      this.#groupOf(groups, txn)?.left.push(txn);
    }
    for (const txn of right) {
      this.#groupOf(groups, txn)?.right.push(txn);
    }

    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    for (const group of groups.values()) {
      this.#resolve(group, outcome);
    }

    this.#reject(left, right, outcome);
    this.#reject(right, left, outcome);
    return outcome.result(left, right);
  }

  #resolve<TLeft, TRight>(group: Group<TLeft, TRight>, outcome: RuleOutcome<TLeft, TRight>): void {
    if (group.left.length === 0 || group.right.length === 0) {
      return;
    }

    if (group.left.length > 1 || group.right.length > 1) {
      outcome.diverge(BreakType.Ambiguous, group.left, group.right, `... counterparty "${group.name}" and the same amount`);
      return;
    }

    outcome.match(group.left, group.right, `same counterparty "${group.name}", amount and currency`);
  }
}
```

For each group:

| Group                                  | Result                                                 |
| -------------------------------------- | ------------------------------------------------------ |
| One transaction on each side           | match, with the rule's name and a reason               |
| More than one on either side           | `ambiguous` break with all of them                     |
| One side only                          | passed on in `left` / `right`, with a rejection        |

`outcome.result(left, right)` passes on what was not placed, in the original order, so the rule stays deterministic and every transaction lands in exactly one place, on its own side. A transaction with no counterparty never enters a group, so it is passed on untouched.

The rejection names the closest candidate (same counterparty, another amount) when there is one. `explain()` shows it as a near miss:

```ts
outcome.reject(txn, `same counterparty "${name}", but the amounts differ: ...`, candidate);
```

## Using it

A custom rule goes in the list like any other, from the strongest evidence to the weakest:

```ts
const reconciler = new Reconciler({
  rules: [new ReferenceRule(), new CounterpartyRule(), new AmountDateRule()],
});
const report = reconciler.run(payments, statement);
```

```text
✓ pag-1 (ledger · -R$3,500.00 · 2026-12-05) matched
  → counterparty matched it with deb-1 (bank): same counterparty "IMOBILIARIA SOL", amount and currency

✗ pag-4 (ledger · -R$120.00 · 2026-12-12) did not match
  • counterparty: near miss with deb-4 (bank): same counterparty "PAPELARIA CENTRAL", but the amounts differ: -12000 vs -12500 BRL (minor units)
  • amount-date: no transaction with the same amount and currency on the other side
  → missing_external: no rule found this transaction on the external (right) side
```

- The rent was debited two days after the date in your system; `AmountDateRule` with no tolerance would have missed it, but the counterparty is enough.
- Two energy bills of R$ 189,90 and two debits of the same value: the rule cannot tell which is which, so they are one `ambiguous` break.
- The stationery supplier charged R$ 5,00 more: a near miss, reported on both sides.

## Testing a rule

`confere/testing` builds transactions with defaults and adds Jest matchers, so a rule can be tested in a few lines. See [docs/testing.md](../testing.md).

```ts
const report = new Reconciler({ rules: [new CounterpartyRule()] }).run(
  ledger([{ amount: -100, counterparty: "Loja Á" }]),
  statement([{ amount: -100, counterparty: "LOJA A" }]),
);

expect(report).toHaveMatched("ledger_1", "bank_1");
```

## Rules of thumb

- Build the result with `RuleOutcome`: `match`, `diverge` and `reject`, then `result(left, right)`.
- Index one side in a `Map` and walk the other once; avoid comparing every pair.
- Decide which transactions go together from the data alone, never from the order they came in, and report ties as `ambiguous`.
- Keep the messages short and specific: they end up in `explain()`, in `toTable` and in the CSV the finance team reads.
- Dates: this rule ignores them, so run it on one period at a time. A rule that compares dates should take a `toleranceDays` option, like the built-in ones.
