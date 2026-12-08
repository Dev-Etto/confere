<h1 align="center">confere</h1>

<p align="center">
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://www.npmjs.com/package/confere"><img src="https://img.shields.io/npm/v/confere.svg" alt="npm"></a>
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://img.shields.io/badge/coverage-100%25%20lines-brightgreen.svg" alt="Coverage"></a>
  <a href="https://www.npmjs.com/package/confere"><img src="https://img.shields.io/badge/dependencies-0-brightgreen.svg" alt="Zero dependencies"></a>
  <a href="LICENSE"><img src="https://img.shields.io/npm/l/confere.svg" alt="License: MIT"></a>
</p>

<p align="center">
  <strong>Deterministic, explainable financial reconciliation engine for Node.js.</strong><br/>
  Does your money add up? <code>confere</code>.
</p>

<p align="center">
  <a href="./README.pt-BR.md">Leia em Português</a> ·
  <a href="https://dev-etto.github.io/confere/">API documentation</a> ·
  <a href="docs/recipes/README.md">Recipes</a>
</p>

---

Your system says you received **$480,000** this month. The bank deposited **$472,318**. Where is the difference? Fees, a duplicated payment, a refund, a payout that settles in D+30, or money that never arrived?

confere compares **what your system recorded** with **what actually happened to the money** (bank statements, PSP reports), matches each transaction, and **explains every difference**. Zero runtime dependencies, ESM and CommonJS, fully typed.

## Quick start

```bash
npm install confere
```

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

Every result falls into one of three groups:

| Result                             | Example                                                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| ✅ **Matched**                     | A $100 payment with the same reference on both sides                                                      |
| 🟡 **Matched with an explanation** | $100 sold, $96.01 received: the difference is the PSP fee                                                 |
| 🔴 **Break**                       | Paid in your system but missing from the statement, duplicated, or a different amount with no explanation |

<p align="center"><img src="docs/assets/explain-en.svg" alt="explain() showing why one payment matched and why another did not" width="820"></p>

## Without writing code

```bash
npx confere payments.csv statement.ofx --preset pix --format md
```

<p align="center"><img src="docs/assets/cli-en.svg" alt="The confere command line reconciling two CSV files" width="820"></p>

The command reads CSV, OFX and JSON files, prints a table, CSV, Markdown or JSON, and exits with `1` when there are breaks, so a CI job can fail on divergences. `npx confere init` writes a commented `confere.config.ts`. See [docs/cli.md](docs/cli.md).

## Three ways to use it

1. **Shortcut**: `confere(left, right, options?)` runs the default rules: first by reference, then by amount and date (`toleranceDays`, default `0`).
2. **Presets**: ready-made setups for a region or a payment method, such as `presets.pix()` and `presets.boleto()` from `confere/br`, with the rules, the settlement term and the business calendar:

   ```ts
   import { Reconciler } from "confere";
   import { presets } from "confere/br";

   const report = new Reconciler(presets.pix({ fee: { percent: 0.99 } })).run(payments, statement, { asOf: "2026-12-07" });
   ```

3. **`Reconciler` with your own rules**: pick the rules and their order, starting from the defaults if you like:

   ```ts
   import { defaultRules, FeeRule, Reconciler } from "confere";

   const reconciler = new Reconciler({
     rules: [...defaultRules({ toleranceDays: 2 }), new FeeRule({ percent: 3.99, fixed: 39 })],
   });
   ```

## Features

- **Rules**: by reference, by amount and date window, with PSP fees (`FeeRule`), payouts in batches N:1 (`PayoutRule`), or [your own](docs/recipes/custom-rule.md) by extending `Rule`.
- **`explain()`** for every transaction, with near misses: see why something did _not_ match.
- **Settlement terms** (D+N) on business calendars that are immutable and extensible: `calendars.br()`, or yours with `CustomCalendar`. See [docs/calendars.md](docs/calendars.md).
- **Files**: [CSV](docs/csv.md) (`confere/csv`), [OFX](docs/ofx.md) (`confere/ofx`) and [CNAB 240/400](docs/cnab.md) return files (`confere/br`), straight into transactions.
- **Outputs**: `toTable`, `toCSV` and `toMarkdown` for the terminal, the finance team or a pull request. See [docs/outputs.md](docs/outputs.md).
- **Money** with no floating point: `toMinor("R$ 1.234,56")` and `formatMoney`, for any ISO 4217 currency.
- **Errors with stable codes** that say how to fix them ([docs/errors.md](docs/errors.md)), messages in English and Brazilian Portuguese ([docs/locales.md](docs/locales.md)), and progress events for large batches.
- **Testing helpers** (`confere/testing`): builders and Jest/Vitest matchers. See [docs/testing.md](docs/testing.md).

## Principles

These are guarantees, not options:

1. **Money is never a float.** Amounts are integers in the currency's minor unit (R$ 10,50 is `1050`; ¥1,500 is `1500`), always with a currency code.
2. **When in doubt, it's a break.** If two candidates fit, confere reports both as `ambiguous`. A clean report that is wrong is worse than no report.
3. **Deterministic.** The same input always produces the same output, in any order, so last month's reconciliation can be re-run and audited.
4. **Audit trail.** Every match records which rule matched it and why.
5. **Different currencies never match** without an explicit exchange rule.
6. **Flexible where you extend it, strict where it guarantees correctness.**

## Performance

100 thousand transactions on each side reconcile in about 0.3 s, and 1 million in about 4 s (Node.js 22, Apple M5), with the default rules. Run `npm run bench` to measure on your machine; see [docs/benchmark.md](docs/benchmark.md).

## Recipes

Step-by-step guides, each with an example in `examples/` that runs in CI:

| Recipe                                                        | Example                                                 |
| ------------------------------------------------------------- | ------------------------------------------------------- |
| [Pix × OFX statement](docs/recipes/pix-ofx.md)                | [`examples/pix-ofx`](examples/pix-ofx/index.ts)         |
| [PSP with fees](docs/recipes/psp-fees.md)                     | [`examples/psp-fees`](examples/psp-fees/index.ts)       |
| [Payouts in batches (N:1)](docs/recipes/payouts.md)           | [`examples/payouts`](examples/payouts/index.ts)         |
| [Boleto with a CNAB return file](docs/recipes/boleto-cnab.md) | [`examples/boleto-cnab`](examples/boleto-cnab/index.ts) |
| [Writing your own rule](docs/recipes/custom-rule.md)          | [`examples/custom-rule`](examples/custom-rule/index.ts) |

Try it in the browser in the [playground on StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground).

## Brazil-first, global by design

The core knows nothing about any country: currencies, calendars and reference formats are pluggable. Brazil is the first and most complete regional preset (Pix, boleto, CNAB and the banking calendar), and the model for presets from other countries: see [docs/regional-preset.md](docs/regional-preset.md).

## Documentation

- [API reference](https://dev-etto.github.io/confere/): every export, with examples.
- Guides: [calendars](docs/calendars.md), [payouts](docs/payouts.md), [CSV](docs/csv.md), [OFX](docs/ofx.md), [CNAB](docs/cnab.md), [outputs](docs/outputs.md), [command line](docs/cli.md), [languages](docs/locales.md), [testing](docs/testing.md), [errors](docs/errors.md), [benchmark](docs/benchmark.md).
- [Changelog](CHANGELOG.md).

## Contributing

Ideas, use cases and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for the architecture, how to write a rule and the project's standards, and the [good first issues](https://github.com/Dev-Etto/confere/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) to start with.

## License

[MIT](LICENSE) © [João Neto](https://github.com/Dev-Etto), author of [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_ (Portuguese): "does it add up?"
