<p align="center">
  <img src="./docs/assets/banner.svg" alt="confere: does your money add up?" width="640">
</p>

Read this in other languages: [Português (Brasil)](./README.pt-BR.md)

# confere

[![CI](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/confere.svg)](https://www.npmjs.com/package/confere)
[![Coverage](https://img.shields.io/badge/coverage-100%25-brightgreen.svg)](https://github.com/Dev-Etto/confere/actions/workflows/ci.yml)
[![Zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](https://www.npmjs.com/package/confere)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A **deterministic**, **explainable** and **zero-dependency** financial reconciliation engine for Node.js, written in TypeScript. confere compares **what your system recorded** with **what actually happened to the money** (bank statements, PSP reports, return files), matches every transaction and **explains every difference**, down to the transaction that _almost_ matched.

---

## 💡 Why use confere?

Your system says you received **$480,000** this month. The bank deposited **$472,318**. Where is the difference? Fees, a duplicated payment, a refund, a payout that settles in D+30, or money that never arrived? Most teams answer with spreadsheets or a fragile script. confere answers it in a few lines, and tells you why.

- **🧮 Money is never a float.** Amounts are integers in minor units, parsed from text without floating point, with exact fee math.
- **🔎 Every result is explained.** `explain()` says which rule matched a transaction, or what every rule tried and how close it came.
- **🚫 It never guesses.** When two candidates fit, both become an `ambiguous` break. A clean report that is wrong is worse than no report.
- **🔁 Deterministic.** The same input gives the same report in any order, so last month can be re-run and audited.
- **🇧🇷 Brazil-first, global by design.** Pix, boleto, CNAB and the banking calendar ship in `confere/br`; the core knows no country.
- **📄 Reads your files.** CSV, OFX and CNAB straight into transactions, with errors that name the line.
- **⚡ Fast and light.** 100 thousand transactions per side in about 0.3 s, zero runtime dependencies, and a lean package: no source maps, no sources, only what runs.
- **🎯 Native TypeScript.** Typed column mapping, typed reports, and errors with stable codes that say how to fix them.

## 📦 Installation

```bash
npm install confere
```

Node.js 22.12 or newer. confere is published as ES modules with type declarations; CommonJS projects load it with `require()`, which Node.js supports for ES modules from 22.12.

## 🚀 Quick Start

```ts
import { confere, explain } from "confere";

const payments = [
  { id: "pay_1", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "pay_123", source: "ledger", amount: 10000, currency: "BRL", date: "2026-12-03", reference: "E123" },
];

const bankStatement = [
  { id: "stmt_1", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-01", reference: "E1" },
  { id: "stmt_88", source: "bank", amount: 10000, currency: "BRL", date: "2026-12-06" },
];

const report = confere(payments, bankStatement, { toleranceDays: 2 });

report.summary.matches; // 1
report.summary.unexplained; // { BRL: 20000 }

explain(report, "pay_123")?.text;
// ✗ pay_123 (ledger · R$100.00 · 2026-12-03) did not match
//   • reference: reference "E123" not found on the other side
//   • amount-date: near miss with stmt_88 (bank): same amount and currency on 2026-12-06, but 1 day(s) outside the ±2 day window
//   → missing_external: no rule found this transaction on the external (right) side
```

<p align="center"><img src="docs/assets/explain-en.gif" alt="explain() showing why one payment matched and why another did not" width="820"></p>

Every transaction ends up in one of three places:

| Result                             | Example                                                                                                   |
| :--------------------------------- | :-------------------------------------------------------------------------------------------------------- |
| ✅ **Matched**                     | A $100 payment with the same reference on both sides                                                      |
| 🟡 **Matched with an explanation** | $100 sold, $96.01 received: the difference is the PSP fee                                                 |
| 🔴 **Break**                       | Paid in your system but missing from the statement, duplicated, or a different amount with no explanation |

## 🧭 How it works

```
validate → canonical order → dedupe → rules, in order → classify → report
```

1. **Validate**: every transaction has an integer amount in minor units, an ISO 4217 currency, a real `YYYY-MM-DD` date and an id unique in its source.
2. **Canonical order**: each side is sorted, so the report never depends on the order of the input.
3. **Dedupe**: copies within a source become `duplicate` breaks; the first one goes on.
4. **Rules**: each rule receives what the previous ones left, from the strongest evidence (a shared reference) to the weakest (amount and date).
5. **Classify**: what no rule placed becomes `missing_external`, `missing_internal` or, within a settlement term, `pending_settlement`.

A transaction is a plain object:

```ts
interface Txn<TOriginal = unknown> {
  id: string; // unique within its source
  source: string; // where it came from, e.g. "ledger" or "bank"
  amount: number; // integer in minor units: R$ 10,50 is 1050
  currency: string; // ISO 4217, e.g. "BRL"
  date: string; // "YYYY-MM-DD", no time or time zone
  reference?: string; // shared by both sides when available, e.g. a Pix txid
  counterparty?: string;
  original?: TOriginal; // your record, kept for context
}
```

The report is plain and JSON-safe: `{ matches, breaks, rejections, summary }`.

| Break type           | Meaning                                                                |
| :------------------- | :--------------------------------------------------------------------- |
| `missing_external`   | In your system, not on the statement (and past its settlement term)    |
| `missing_internal`   | On the statement, not in your system                                   |
| `amount_mismatch`    | Same reference, different amounts with no explanation                  |
| `duplicate`          | The same transaction twice in one source                               |
| `ambiguous`          | More than one candidate fits, so none was chosen                       |
| `pending_settlement` | Not on the statement yet, but still within its settlement term (D+N)   |

## 🧩 Three ways to use it

### 1. `confere(left, right, options?)`

The default rules, in one line: first by reference, then by amount and date.

```ts
const report = confere(payments, bankStatement, { toleranceDays: 1 });
```

| Option                | Type                | Default | Description                                                         |
| :-------------------- | :------------------ | :------ | :------------------------------------------------------------------ |
| `toleranceDays`       | `number`            | `0`     | Days apart the dates may be in the amount and date rule.            |
| `normalizeReferences` | `boolean`           | `false` | Trim and uppercase references before comparing them.               |
| `duplicates`          | `DuplicateOptions`  | `{}`    | How copies are found within a source. See [Duplicates](#-duplicates). |
| `settlement`          | `SettlementOptions` | none    | Settlement term (D+N) of the left side. Requires `asOf`.            |
| `asOf`                | `string`            | none    | The last day the right side covers (`YYYY-MM-DD`).                  |
| `locale`              | `"en" \| "pt-BR" \| "es"` | global  | Language of the reasons in the report.                              |

### 2. Presets

Ready-made setups for a payment method, with the rules, the settlement term and the business calendar:

```ts
import { Reconciler } from "confere";
import { presets } from "confere/br";

const reconciler = new Reconciler(presets.pix({ fee: { percent: 0.99 } }));
const report = reconciler.run(payments, statement, { asOf: "2026-12-07" });
```

### 3. `Reconciler` with your own rules

Pick the rules and their order, starting from the defaults if you like:

```ts
import { defaultRules, FeeRule, Reconciler } from "confere";

const reconciler = new Reconciler({
  rules: [...defaultRules({ toleranceDays: 2 }), new FeeRule({ percent: 3.99, fixed: 39 })],
});

const report = reconciler.run(payments, bankStatement);
```

| Option       | Type                  | Default  | Description                                                                 |
| :----------- | :-------------------- | :------- | :-------------------------------------------------------------------------- |
| `rules`      | `Rule[]`              | —        | The rules, from the strongest to the weakest. At least one.                 |
| `duplicates` | `DuplicateOptions`    | `{}`     | How copies are found within a source.                                       |
| `settlement` | `SettlementOptions`   | none     | `{ calendar, days }`: the left side settles D+`days` on `calendar`.         |
| `locale`     | `"en" \| "pt-BR" \| "es"` | global   | Language of the reasons and errors of a run.                                |

`run(left, right, { asOf })` takes the reference date, required with a settlement term. confere never reads the clock: the same run always gives the same report.

## 📏 Rules

### `ReferenceRule`

Matches by `currency + reference`. Same reference with different amounts is an `amount_mismatch`; the same reference more than once is `ambiguous`.

| Option      | Type                                | Default | Description                                                                      |
| :---------- | :---------------------------------- | :------ | :------------------------------------------------------------------------------- |
| `normalize` | `boolean \| (reference) => string`  | `false` | `true` trims and uppercases; a function normalizes your way (e.g. only digits).  |

### `AmountDateRule`

Matches by `currency + amount` within a date window, for statements without a shared id. Near misses (the same amount a day outside the window) are kept for `explain()`.

| Option          | Type     | Default | Description                         |
| :-------------- | :------- | :------ | :---------------------------------- |
| `toleranceDays` | `number` | `0`     | Days apart the dates may be.        |

### `FeeRule`

Matches a sale with what the PSP paid after its fee: R$ 100,00 at 3.99% is R$ 96,01. The fee is computed exactly, with integers, and recorded as the match's `explainedDifference`. confere ships no PSP's fees: set your own.

| Option          | Type                                          | Default     | Description                                                            |
| :-------------- | :-------------------------------------------- | :---------- | :--------------------------------------------------------------------- |
| `percent`       | `number`                                      | `0`         | Percentage fee, e.g. `3.99`, up to six decimals.                       |
| `fixed`         | `number`                                      | `0`         | Fixed fee per transaction, in minor units.                             |
| `rounding`      | `"half-up" \| "half-even" \| "down" \| "up"` | `"half-up"` | How the percentage part is rounded to the minor unit.                  |
| `toleranceDays` | `number`                                      | `0`         | Days apart the dates may be.                                           |
| `sameReference` | `boolean`                                     | `false`     | Also require the same reference, to run it before `ReferenceRule`.     |
| `normalize`     | `boolean \| (reference) => string`            | `false`     | How references are normalized with `sameReference`.                    |

### `PayoutRule`

Matches one credit with the many sales it pays (N:1), minus fees, without searching for combinations that happen to add up. Groups are formed by payout id, or by the date the sales are expected to settle; if more than one grouping closes the sum, it is `ambiguous`. See [docs/payouts.md](docs/payouts.md).

```ts
import { calendars, PayoutRule } from "confere";

const payouts = new PayoutRule({
  settlement: { calendar: calendars.br(), days: 2 },
  fee: { percent: 3.99 },
});
```

| Option          | Type                                     | Default     | Description                                                          |
| :-------------- | :--------------------------------------- | :---------- | :------------------------------------------------------------------- |
| `payoutId`      | `(txn) => string \| { left, right }`     | none        | Reads the payout id of each side.                                    |
| `settlement`    | `SettlementOptions`                      | none        | Groups sales by the day they settle (D+N).                           |
| `toleranceDays` | `number`                                 | `0`         | Days the credit may be from the expected date.                       |
| `fee`           | `FeeRule \| { percent, fixed, rounding }` | no fee      | The fee on each sale.                                                |
| `maxGroupSize`  | `number`                                 | no limit    | Largest group checked by window.                                     |

### Your own rule

Extend `Rule`, or pass any object with a `name` and a `match` method. `RuleOutcome` keeps the contract for you: every transaction ends up in exactly one place, and what the rule did not place is passed on, in order.

```ts
import { Rule, RuleOutcome, type RuleResult, type Txn } from "confere";

class SameIdRule extends Rule {
  readonly name = "same-id";

  match<TLeft, TRight>(left: readonly Txn<TLeft>[], right: readonly Txn<TRight>[]): RuleResult<TLeft, TRight> {
    const outcome = new RuleOutcome<TLeft, TRight>(this.name);
    const byId = new Map(right.map((txn) => [txn.id, txn]));

    for (const txn of left) {
      const other = byId.get(txn.id);
      if (other === undefined) {
        outcome.reject(txn, "no transaction with the same id on the other side");
        continue;
      }

      outcome.match([txn], [other], "same id");
    }

    return outcome.result(left, right);
  }
}
```

> [!NOTE]
> Rules run in order and each one only sees what the previous left, so put the strongest evidence first. See the [Writing your own rule](docs/recipes/custom-rule.md) recipe.

## 🔍 `explain()`

```ts
explain(report, "pay_123")?.text; // or explain(report, { source: "ledger", id: "pay_123" })
```

It returns a structured explanation (`status`, `rule` or `breakType`, `counterparts`, `attempts`) and a readable `text`. The report stays a plain object: `explain()` works on a report read back from JSON, and indexes it once for fast repeated calls.

## 📄 Reading files

| Entry point   | Function                 | Reads                                                                |
| :------------ | :----------------------- | :------------------------------------------------------------------- |
| `confere`     | `fromRecords`            | Your rows (database, API, spreadsheet) with a typed column mapping   |
| `confere/csv` | `parseCsv`, `fromCsv`    | CSV with any delimiter, quotes, UTF-8 or Latin-1, lines before the header |
| `confere/ofx` | `parseOfx`, `fromOfx`    | OFX 1.x (SGML) and 2.x (XML) bank and credit card statements         |
| `confere/br`  | `parseCnab`, `fromCnab`  | CNAB 240/400 boleto return files, with pluggable bank layouts        |

```ts
import { readFileSync } from "node:fs";
import { fromCsv } from "confere/csv";
import { fromOfx } from "confere/ofx";
import { toMinor } from "confere/br";

const ledger = fromCsv<"id" | "valor" | "data" | "txid">(
  readFileSync("pagamentos.csv"),
  { id: "id", amount: (row) => toMinor(row.valor), date: (row) => row.data.split("/").reverse().join("-"), reference: "txid" },
  { source: "ledger", currency: "BRL" },
);
const bank = fromOfx(readFileSync("extrato.ofx"), { source: "bank" });
```

Every problem names the line of the file, and a mapped column the file does not have is an error, never an empty field. See [CSV](docs/csv.md), [OFX](docs/ofx.md) and [CNAB](docs/cnab.md).

## 📤 Outputs

```ts
import { toCSV, toMarkdown, toTable } from "confere";

console.log(toTable(report)); // terminal
writeFileSync("breaks.csv", toCSV(report, { locale: "pt-BR", delimiter: ";" })); // the finance team
await postComment(toMarkdown(report)); // a pull request, Slack or e-mail
```

| Option      | Type                  | Default    | Description                                                                    |
| :---------- | :-------------------- | :--------- | :----------------------------------------------------------------------------- |
| `locale`    | `string`              | `"en-US"`  | Locale of the amounts and of the labels.                                       |
| `language`  | `"en" \| "pt-BR" \| "es"` | of `locale` | Language of the labels, when it differs from the one of `locale`.             |
| `delimiter` | `string`              | `","`      | `toCSV` only: the field separator.                                             |
| `include`   | `"breaks" \| "all"`   | `"breaks"` | `toCSV` only: `"all"` adds the matched transactions and their rule, for audits. |

## 💰 Money

```ts
import { formatMoney, toMinor } from "confere";

toMinor("R$ 1.234,56", "BRL", { locale: "pt-BR" }); // 123456
toMinor("1,234.56", "USD"); // 123456
toMinor(0.1 + 0.2, "BRL"); // throws CONFERE_TOO_MANY_DECIMALS instead of rounding
formatMoney(123456, "BRL", "pt-BR"); // "R$ 1.234,56"
```

`toMinor` never goes through a float, follows the decimals of every ISO 4217 currency (JPY has none, BHD has three), and refuses text it would have to guess (`"1.234"` without a locale).

## 📅 Calendars and settlement

Settlement terms count business days of **whoever settles the money**. `calendars.br()` has the Brazilian national holidays (with Easter-based ones and Carnival), and `CustomCalendar` builds any other, immutably:

```ts
import { calendars, confere } from "confere";

const saoPaulo = calendars.br().add({ month: 1, day: 25 }, { month: 7, day: 9 });

const report = confere(payments, statement, {
  settlement: { calendar: saoPaulo, days: 1 },
  asOf: "2026-12-07",
});
```

A transaction not on the statement yet but still within its term is `pending_settlement`, with its `expectedSettlement` date. See [docs/calendars.md](docs/calendars.md).

## 🇧🇷 `confere/br`

| Export                               | What it does                                                                   |
| :----------------------------------- | :----------------------------------------------------------------------------- |
| `presets.pix(options?)`              | Pix by `txid`/end-to-end id, then by amount and date; D+0 on `calendars.br()` |
| `presets.boleto(options?)`           | Boleto by "nosso número"; D+1 on `calendars.br()`                              |
| `PixRule`, `BoletoRule`              | The reference rules of the presets, with their normalizers                     |
| `toMinor`, `formatMoney`             | BRL and `pt-BR` by default: `toMinor("R$ 1.234,56")`                           |
| `parseCnab`, `fromCnab`, `cnabLayouts` | CNAB 240/400 return files (FEBRABAN 240, Itaú 400, Bradesco 400, Santander 400)|

Both presets take `fee` (`{ percent, fixed, rounding }`), `settlementDays` and `calendar`; `pix` also takes `toleranceDays`.

## 🖥️ Command line

```bash
npx confere payments.csv statement.ofx --preset pix --format md
```

<p align="center"><img src="docs/assets/cli-en.gif" alt="The confere command line reconciling two CSV files" width="820"></p>

It reads CSV, OFX and JSON, prints a table, CSV, Markdown or JSON, and exits with `1` when there are divergences, so a CI job can fail on them. `npx confere init` writes a commented `confere.config.ts`. See [docs/cli.md](docs/cli.md).

## 🎧 Events

`Reconciler` extends `EventEmitter`, for logging and monitoring large batches:

```ts
import { ReconcilerEvent } from "confere";

reconciler.on(ReconcilerEvent.Break, (brk) => logger.warn(brk.type, brk.reason));
reconciler.on(ReconcilerEvent.Progress, ({ stage, rule, completed, total }) => {
  logger.info(`${completed}/${total} ${rule ?? stage}`);
});
```

## 🧹 Duplicates

Two transactions of the same source with the same reference, amount and date are copies: the first goes on, the others become `duplicate` breaks. Installments and refunds that share a reference are not copies. For transactions without a reference, choose the fields that identify a copy:

```ts
new Reconciler({ rules, duplicates: { fields: ["amount", "date", "counterparty"] } });
```

## 🌐 Languages

Messages are in English by default, and in Brazilian Portuguese or Spanish on request; error codes, rule names and break types are never translated.

```ts
import { setLocale } from "confere";

setLocale("pt-BR"); // or { locale: "pt-BR" } on a Reconciler, confere(), explain() or an output
```

## 🧪 Testing your reconciliation

`confere/testing` has builders with sensible defaults and Jest/Vitest matchers:

```ts
import { confere } from "confere";
import { confereMatchers, ledger, statement } from "confere/testing";

expect.extend(confereMatchers);

const report = confere(ledger([1000, 2500]), statement([1000]));

expect(report).toHaveMatched("ledger_1", "bank_1");
expect(report).toHaveBreak("missing_external", "ledger_2");
```

## 🚨 Errors

Every error is a `ConfereError` with a stable `code`, a message that says what happened and how to fix it, and a link to [its section in the docs](docs/errors.md):

```
ConfereError [CONFERE_FLOAT_AMOUNT]: amount 10.5 (txn "pay_123") is not an integer.
confere works in minor units: R$ 10,50 must be 1050.
Docs: https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount
```

## ⚡ Performance

With the default rules, on Node.js 22 and an Apple M5:

| Transactions per side | Time    |
| --------------------: | ------: |
| 10,000                | 39 ms   |
| 100,000               | 0.33 s  |
| 1,000,000             | ~4.5 s  |

Run `npm run bench` on your machine; see [docs/benchmark.md](docs/benchmark.md). An acceptance test reconciles a simulated month of an online store (Pix, boleto and card payouts, with one of every problem) against an answer key computed without confere, and must match it exactly.

## 🧱 Principles

These are guarantees, not options:

1. **Money is never a float.** Integers in the currency's minor unit, always with a currency code.
2. **When in doubt, it's a break.** confere never guesses between candidates.
3. **Deterministic.** The same input gives the same output, in any order.
4. **Audit trail.** Every match records the rule that made it and why.
5. **Different currencies never match.**
6. **Flexible where you extend it, strict where it guarantees correctness.**

## 📚 Documentation and recipes

- [API reference](https://dev-etto.github.io/confere/): every export, with examples.
- Guides: [calendars](docs/calendars.md) · [payouts](docs/payouts.md) · [CSV](docs/csv.md) · [OFX](docs/ofx.md) · [CNAB](docs/cnab.md) · [outputs](docs/outputs.md) · [command line](docs/cli.md) · [languages](docs/locales.md) · [testing](docs/testing.md) · [errors](docs/errors.md) · [benchmark](docs/benchmark.md) · [regional presets](docs/regional-preset.md)
- Recipes, each with an example that runs in CI: [Pix × OFX statement](docs/recipes/pix-ofx.md) · [PSP with fees](docs/recipes/psp-fees.md) · [Payouts in batches (N:1)](docs/recipes/payouts.md) · [Boleto with a CNAB return file](docs/recipes/boleto-cnab.md) · [Writing your own rule](docs/recipes/custom-rule.md)
- Try it in the browser in the [playground on StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground).
- [Changelog](CHANGELOG.md)

## 🤝 Contributing

Ideas, use cases and pull requests are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains the architecture, how to write a rule and the project's standards, and the [good first issues](https://github.com/Dev-Etto/confere/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) are a good place to start. Questions go to [Discussions](https://github.com/Dev-Etto/confere/discussions), and security problems to [SECURITY.md](SECURITY.md).

## 📜 License

Distributed under the [MIT License](LICENSE).

Copyright (c) 2026 João Neto - [DevEtto](https://github.com/Dev-Etto). Author of [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_ (Portuguese): "does it add up?"
