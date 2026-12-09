# Testing your integration

`confere/testing` helps you test the code that feeds confere and reads its reports: builders that make transactions with sensible defaults, and Jest matchers with readable failure messages. It is a separate entry point, has no runtime dependencies and does not import Jest.

```ts
import { BreakType, confere } from "confere";
import { confereMatchers, ledger, statement } from "confere/testing";

expect.extend(confereMatchers);

it("flags a payment the bank never received", () => {
  const report = confere(ledger([1000, 2500]), statement([1000]));

  expect(report).toHaveMatched("ledger_1", "bank_1");
  expect(report).toHaveBreak(BreakType.MissingExternal, "ledger_2");
});
```

## Builders

| Builder                       | Builds                                                                   |
| ----------------------------- | ------------------------------------------------------------------------ |
| `txn(overrides?)`             | One transaction.                                                         |
| `ledger(items, defaults?)`    | The internal side: transactions from the `"ledger"` source.              |
| `statement(items, defaults?)` | The external side: transactions from the `"bank"` source.                |
| `resetIds()`                  | Starts the id counters over.                                             |
| `createBuilders(base?)`       | A new set of the builders above, with its own counters and base fields.  |

Every field you leave out gets a default:

| Field      | Default                                                    |
| ---------- | ---------------------------------------------------------- |
| `id`       | `<source>_<n>`, counting per source: `ledger_1`, `bank_1`… |
| `source`   | `"ledger"` (`"bank"` in `statement`)                       |
| `amount`   | `1000` (R$ 10,00 in minor units)                           |
| `currency` | `"BRL"`                                                    |
| `date`     | `"2026-01-01"`                                             |

An item of `ledger` or `statement` is the fields of a transaction or just its amount. `defaults` applies to every item of the list, and fields set to `undefined` are ignored, so a helper can pass optional values through:

```ts
txn({ amount: 2500, reference: "E1" });
// { id: "ledger_1", source: "ledger", amount: 2500, currency: "BRL", date: "2026-01-01", reference: "E1" }

ledger([1000, { amount: 2500, reference: "E2" }], { date: "2026-12-01" });
statement([{ id: "stmt_1", amount: 1000 }], { source: "psp" });

const bank = (id: string, amount: number, reference?: string) => txn({ source: "bank", id, amount, reference });
```

The builders do not validate, so you can build an invalid transaction to test how your code handles it.

### Deterministic ids

Generated ids depend on how many transactions of that source were built before. Jest loads each test file in a fresh module registry, so the counters start at 1 in every file, but inside a file they keep counting from test to test. When a test relies on the generated ids, reset them, or give the test its own builders:

```ts
beforeEach(resetIds);

const { ledger, statement } = createBuilders({ currency: "USD", date: "2026-12-01" });
```

## Matchers

| Matcher                             | Passes when                                                                 |
| ----------------------------------- | --------------------------------------------------------------------------- |
| `toHaveNoBreaks()`                  | The report has no breaks.                                                   |
| `toHaveBreak(type, txn?)`           | The report has a break of `type`, with `txn` in it when given.              |
| `toHaveMatched(txn, counterpart?)`  | `txn` is in a match, with `counterpart` in the same match when given.       |

A transaction is its id, or `{ source, id }` when the same id exists in more than one source. Every matcher supports `.not`, and throws a `TypeError` when the value is not a report.

The failure message shows what `explain()` says about the transaction, or the breaks as a [`toTable`](outputs.md) table:

```
expected ledger_2 to have matched with bank_1, but it did not:

✗ ledger_2 (ledger · R$25.00 · 2026-01-01) did not match
  • amount-date: no transaction with the same amount and currency on the other side
  → missing_external: no rule found this transaction on the external (right) side
```

### Registering the matchers

The matchers are plain functions with the `expect.extend` signature, so they work with Jest and Vitest. Register them once in a setup file (`setupFilesAfterEnv` in Jest, `setupFiles` in Vitest):

```ts
import { confereMatchers } from "confere/testing";

expect.extend(confereMatchers);
```

### Types

`ConfereMatchers<R>` declares the matchers. Merge it into your runner's types in a `.d.ts` file included by your `tsconfig.json`.

With `@types/jest` (the global `expect`):

```ts
import type { ConfereMatchers } from "confere/testing";

declare global {
  namespace jest {
    interface Matchers<R, T = {}> extends ConfereMatchers<R> {}
  }
}
```

With `expect` imported from `@jest/globals`:

```ts
import type { ConfereMatchers } from "confere/testing";

declare module "expect" {
  interface Matchers<R extends void | Promise<void>, T = unknown> extends ConfereMatchers<R> {}
}
```

With Vitest:

```ts
import type { ConfereMatchers } from "confere/testing";

declare module "vitest" {
  interface Assertion<T = any> extends ConfereMatchers<T> {}
}
```
