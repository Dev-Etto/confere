# Recipes

Each recipe solves one reconciliation problem end to end, with a runnable example in [`examples/`](../../examples): small anonymized input files, an `index.ts` that reads them, reconciles and prints the report, and assertions on the result. CI runs every example on Node 22 and 24, so the code in these pages is code that works.

| Recipe                                               | Problem                                                              | Example                                                   |
| ---------------------------------------------------- | -------------------------------------------------------------------- | --------------------------------------------------------- |
| [Pix × OFX statement](./pix-ofx.md)                   | Pix charges against the bank's OFX statement, with and without the end-to-end id | [`examples/pix-ofx`](../../examples/pix-ofx)             |
| [PSP with fees](./psp-fees.md)                        | Sales against a PSP report that pays them net of its fees           | [`examples/psp-fees`](../../examples/psp-fees)           |
| [Payouts in batches (N:1)](./payouts.md)              | One bank credit for many sales, by settlement date (D+N)            | [`examples/payouts`](../../examples/payouts)             |
| [Boleto with a CNAB return file](./boleto-cnab.md)    | Issued boletos against the bank's CNAB 400 "arquivo de retorno"     | [`examples/boleto-cnab`](../../examples/boleto-cnab)     |
| [Writing your own rule](./custom-rule.md)             | A `Rule` that matches by counterparty and amount                    | [`examples/custom-rule`](../../examples/custom-rule)     |

## Running the examples

From a clone of the repository:

```bash
npm ci
npm run examples
```

`npm run examples` builds the library and runs each `examples/<recipe>/index.ts` with Node's type stripping, so the examples import `confere`, `confere/br`, `confere/csv` and `confere/ofx` exactly as your code will, from the built package. To run one:

```bash
npm run build
node --experimental-strip-types examples/pix-ofx/index.ts
```

On Node 22.18 or newer (and 23.6+) the flag is not needed. The examples are type-checked by `npm run typecheck` (`examples/tsconfig.json`).

## Playground

[`examples/playground`](../../examples/playground) is a small JavaScript project that depends on `confere` from npm, to open on StackBlitz and edit in the browser:

[Open the playground on StackBlitz](https://stackblitz.com/github/Dev-Etto/confere/tree/main/examples/playground)

> confere is not published on npm yet, so the playground only installs once the first version is released.
