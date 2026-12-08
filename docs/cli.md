# Command line

Reconcile two files without writing code:

```bash
npx confere ledger.csv extrato.ofx --preset pix
```

```
1 matched · 1 break · unexplained: R$ 250,50

Type              Source  ID     Date        Amount     Reason
────────────────  ──────  ─────  ──────────  ─────────  ───────────────────────────────────────────────────────────
missing_external  ledger  pay_2  2026-12-02  R$ 250,50  no rule found this transaction on the external (right) side
```

The first file is the internal side (your system), the second the external side (bank or PSP). The format comes from the extension: `.csv`, `.ofx` or `.json` (an array of transactions).

| Option                         | What it does                                                                |
| ------------------------------ | --------------------------------------------------------------------------- |
| `--preset <pix\|boleto>`       | Ready-made rules for Brazil. Files are read as `pt-BR` and `BRL`.           |
| `--tolerance <days>`           | Days apart the dates may be. Default: `0`.                                  |
| `--format <table\|csv\|md\|json>` | Output format. Default: `table`.                                         |
| `--currency <code>`            | Currency of CSV files without a currency column.                            |
| `--locale <locale>`            | How amounts and slash dates are written, and how amounts are shown.         |
| `--as-of <YYYY-MM-DD>`         | Last day the external file covers, for settlement terms. Default: its latest date. |
| `--config <path>`              | Configuration file. Default: `confere.config.ts`, `.mjs` or `.js`.          |

## Exit codes

| Code | Meaning                                                 |
| ---- | ------------------------------------------------------- |
| `0`  | No breaks.                                              |
| `1`  | Breaks found: use it to fail a CI job on divergences.   |
| `2`  | Wrong arguments, or a file or config that can't be read. |

## CSV columns

The CLI finds the usual column names, in English or Portuguese, without case: `id`/`documento`, `amount`/`valor`, `date`/`data`, `currency`/`moeda`, `reference`/`referencia`/`txid`, `counterparty`/`nome`. Without an id column, the line number is the id. Dates are `YYYY-MM-DD`, or `DD/MM/YYYY` with a locale (`MM/DD/YYYY` in `en-US`).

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

Flags win over the file. A `.ts` config needs Node.js 22.18 or newer (type stripping); on older versions, name it `confere.config.mjs`. With `confere` installed in the project, the config can also pass your own `rules`.
