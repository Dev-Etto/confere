# Command line

Reconcile two files without writing code:

```bash
npx confere payments.csv statement.csv --currency USD --locale en-US --tolerance 1
```

```
2 matched · 3 breaks · unexplained: $2,725.00

Type              Source     ID     Date           Amount  Reason
────────────────  ─────────  ─────  ──────────  ─────────  ─────────────────────────────────────────────────────────────
amount_mismatch   payments   pay_3  2026-12-02  $1,200.00  same reference "ch_1003", but amounts differ: 120000 vs 118000 USD (minor units)
amount_mismatch   statement  st_3   2026-12-02  $1,180.00  same reference "ch_1003", but amounts differ: 120000 vs 118000 USD (minor units)
missing_external  payments   pay_4  2026-12-03     $45.00  no rule found this transaction on the external (right) side
missing_internal  statement  st_4   2026-12-03    $300.00  no rule found this transaction on the internal (left) side
```

The files are in [`docs/assets/demo`](assets/demo/payments.csv). The first file is the internal side (your system), the second the external side (bank or PSP). The format comes from the extension: `.csv`, `.ofx` or `.json` (an array of transactions).

| Option                         | What it does                                                                |
| ------------------------------ | --------------------------------------------------------------------------- |
| `--preset <pix\|boleto>`       | Ready-made rules for Brazil. The external file is read as `pt-BR`, both in `BRL`. |
| `--tolerance <days>`           | Days apart the dates may be. Default: `0`.                                  |
| `--format <table\|csv\|md\|json>` | Output format. Default: `table`.                                         |
| `--currency <code>`            | Currency of CSV files without a currency column.                            |
| `--locale <locale>`            | How amounts and slash dates are written in both files, and how amounts are shown. |
| `--lang <en\|pt-BR\|es>`        | Language of the messages. Default: the language of `--locale`, else English. |
| `--as-of <YYYY-MM-DD>`         | Last day the external file covers, for settlement terms. Default: its latest date. |
| `--config <path>`              | Configuration file. Default: `confere.config.ts`, `.mjs` or `.js`.          |

## Exit codes

| Code | Meaning                                                 |
| ---- | ------------------------------------------------------- |
| `0`  | No divergences. Transactions still within their settlement term (`pending_settlement`) are not divergences yet. |
| `1`  | Divergences found: use it to fail a CI job.             |
| `2`  | Wrong arguments, or a file or config that can't be read. |

## CSV columns

The CLI finds the usual column names, in English or Portuguese, without case: `id`/`documento`, `amount`/`valor`, `date`/`data`, `currency`/`moeda`, `reference`/`referencia`/`txid`, `counterparty`/`nome`. Without an id column, the position of the record (1, 2, 3...) is the id. When amounts are already integers in centavos, as databases store them, set `units: "minor"` for that file in the config. Dates are `YYYY-MM-DD`, or `DD/MM/YYYY` with a locale (`MM/DD/YYYY` in `en-US`).

## Configuration file

`npx confere init` writes a commented `confere.config.ts`:

```ts
import type { ConfereConfig } from "confere/cli";

export default {
  preset: "pix",
  toleranceDays: 1,
  internal: { source: "ledger", columns: { reference: "txid" } },
  external: { source: "bank", csv: { delimiter: ";", encoding: "latin1", skipLines: 2 } },
} satisfies ConfereConfig;
```

Flags win over the file, and each file's own settings win over the shared `currency` and `locale`. Errors name the file they come from. A `.ts` config needs Node.js 22.18 or newer (type stripping); on older versions, name it `confere.config.mjs`. With `confere` installed in the project, the config can also pass your own `rules`.
