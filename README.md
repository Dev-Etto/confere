<h1 align="center">confere</h1>

<p align="center">
  <a href="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml"><img src="https://github.com/Dev-Etto/confere/actions/workflows/ci.yml/badge.svg?branch=develop" alt="CI"></a>
</p>

<p align="center">
  <strong>Deterministic, explainable financial reconciliation engine for Node.js.</strong><br/>
  Does your money add up? <code>confere</code>.
</p>

<p align="center">
  <a href="./README.pt-BR.md">Leia em Português</a>
</p>

> 🚧 **Work in progress.** confere is being built in the open and is **not published on npm yet**.
> The API below is the planned design and may change before v1.0. Follow the [roadmap](#roadmap) and the [issues](https://github.com/Dev-Etto/confere/issues).

---

## The problem

Your system says you received **$480,000** this month. The bank deposited **$472,318**.
Where is the difference? Fees, a duplicated payment, a refund, a payout that settles in D+30, or money that never arrived?

Every fintech, marketplace and SaaS that charges customers has to answer this question. Most teams answer it with spreadsheets or a fragile internal script. Go, .NET, PHP and Elixir have reconciliation libraries; **Node.js and TypeScript don't have a reference one**. confere aims to be it.

## What confere does

confere compares **what your system recorded** with **what actually happened to the money** (bank statements, PSP reports), matches each transaction, and **explains every difference**.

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

## Three ways to use it

1. **Shortcut**: `confere(left, right, options?)` runs the default rules: first by reference, then by amount and date (`toleranceDays`, default `0`). One line, no setup.
2. **Presets**: ready-made rules for a region or a provider, such as `confere/br` for Pix and boleto (planned for v0.2).
3. **`Reconciler` with your own rules**: pick the rules and their order, starting from the defaults if you like:

   ```ts
   import { defaultRules, Reconciler } from "confere";

   const reconciler = new Reconciler({
     rules: [...defaultRules({ toleranceDays: 2 }), new MyRule()],
   });

   const report = reconciler.run(payments, bankStatement);
   ```

## Payouts in batches (N:1)

A PSP deposits one credit for many sales, minus its fees. `PayoutRule` matches that credit with the sales it pays, grouped by payout id or by settlement date (D+N), and never searches for combinations that happen to add up: if more than one grouping closes the sum, it is an `ambiguous` break.

```ts
import { calendars, PayoutRule, Reconciler, ReferenceRule } from "confere";

const payouts = new PayoutRule({
  settlement: { calendar: calendars.br(), days: 1 },
  fee: { percent: 3.99 },
});

const reconciler = new Reconciler({ rules: [new ReferenceRule(), payouts] });
```

See [docs/payouts.md](docs/payouts.md) for payout ids, the group size limit and how `explain()` shows each sum.

## Performance

100 thousand transactions on each side reconcile in about 0.3 s, and 1 million in about 4 s (Node.js 22, Apple M5), with the default rules. Run `npm run bench` to measure on your machine; see [docs/benchmark.md](docs/benchmark.md) for the data, each stage and the machine.

## Recipes

Step-by-step guides for common reconciliations, each with an example in `examples/` that runs in CI:

| Recipe                                                         | Example                                        |
| -------------------------------------------------------------- | ---------------------------------------------- |
| [Pix × OFX statement](docs/recipes/pix-ofx.md)                 | [`examples/pix-ofx`](examples/pix-ofx/index.ts)         |
| [PSP with fees](docs/recipes/psp-fees.md)                      | [`examples/psp-fees`](examples/psp-fees/index.ts)       |
| [Payouts in batches (N:1)](docs/recipes/payouts.md)            | [`examples/payouts`](examples/payouts/index.ts)         |
| [Boleto with a CNAB return file](docs/recipes/boleto-cnab.md)  | [`examples/boleto-cnab`](examples/boleto-cnab/index.ts) |
| [Writing your own rule](docs/recipes/custom-rule.md)           | [`examples/custom-rule`](examples/custom-rule/index.ts) |

Run them all with `npm run examples`. To try confere in the browser, open the [playground on StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground) (it installs confere from npm, so it works once the first version is published). See [docs/recipes](docs/recipes/README.md).

## Principles

These are guarantees, not options:

1. **Money is never a float.** Amounts are integers in the currency's minor unit (R$ 10,50 is `1050`; ¥1,500 is `1500`), always with a currency code.
2. **When in doubt, it's a break.** If two candidates fit, confere reports both as `ambiguous`. A clean report that is wrong is worse than no report.
3. **Deterministic.** The same input always produces the same output, so last month's reconciliation can be re-run and audited.
4. **Audit trail.** Every match records which rule matched it and why.
5. **Different currencies never match** without an explicit exchange rule.
6. **Flexible where you extend it, strict where it guarantees correctness.**

## Planned features

- **Multi-pass matching pipeline**: validate → dedupe → match → classify → report.
- **Pluggable rules**: by reference, by amount and date window, with fees, payout batches (N:1), or your own rule by extending `Rule`.
- **`explain()`** with near misses: see why something did _not_ match.
- **Business calendars**: immutable and extensible (`.add()`, `.remove()`, recurring and movable holidays, custom weekends) to handle D+N settlement.
- **Parsers**: CSV (configurable), OFX, CNAB 240/400, and later ISO 20022 CAMT.053.
- **Brazil-first presets** (`confere/br`): Pix, boleto, CNAB and the Brazilian holiday calendar.
- **Developer experience**: errors with stable codes that tell you how to fix them, typed column mapping with autocomplete, ready-made outputs (`toTable`, `toCSV`, `toMarkdown`), a CLI, and testing helpers with Jest matchers.
- **Zero runtime dependencies** in the core.

## Brazil-first, global by design

The core knows nothing about any country: currencies, calendars and reference formats are pluggable. Brazil is the first and most complete regional preset (Pix, boleto, CNAB), and it is the model for presets from other countries.

## Roadmap

| Version  | Scope                                                                                                                       |
| -------- | --------------------------------------------------------------------------------------------------------------------------- |
| **v0.1** | Data model, validation, errors with codes, `Reconciler`, reference and amount/date rules, `explain()`, `confere()` shortcut |
| **v0.2** | Money helpers, typed record mapping, business calendars, D+N settlement, fee rule, `confere/br`                             |
| **v0.3** | Dual ESM/CJS build, CSV, OFX and CNAB parsers, report outputs, CLI                                                          |
| **v0.4** | Payout batches (N:1), `confere/testing`, translated messages, benchmark                                                     |
| **v1.0** | Stable API, documentation site, recipes and examples, npm release                                                           |

Each step is tracked as an issue, in order, in the [issue tracker](https://github.com/Dev-Etto/confere/issues).

## Contributing

confere is at an early stage. Ideas, use cases and feedback are welcome: open an [issue](https://github.com/Dev-Etto/confere/issues).

See [CONTRIBUTING.md](CONTRIBUTING.md) for how to run the project, the branch flow and the commit conventions.

## Author

Built by [João Neto](https://github.com/Dev-Etto), author of [surge-kit](https://github.com/Dev-Etto/surge-kit).

> _confere_ (Portuguese): "does it add up?"
