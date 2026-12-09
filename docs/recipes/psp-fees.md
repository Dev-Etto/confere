# PSP with fees ("PSP com taxas")

You sell R$ 100,00; the PSP keeps 3.99% plus R$ 0,39 and pays R$ 95,62. A plain reference match calls that an `amount_mismatch`. `FeeRule` knows the fee, computes it exactly (no float error) and matches the net amount, recording the fee as the explained difference.

Example: [`examples/psp-fees`](../../examples/psp-fees).

## The input

`vendas.json`, from your database, amounts already in centavos:

```json
[
  { "pedido": "ped-101", "cobranca": "ch_0001", "valor": 10000, "data": "2026-12-01" },
  { "pedido": "ped-102", "cobranca": "ch_0002", "valor": 25000, "data": "2026-12-01" },
  { "pedido": "ped-103", "cobranca": "ch_0003", "valor": 8000, "data": "2026-12-02" },
  { "pedido": "ped-104", "cobranca": "ch_0004", "valor": 5990, "data": "2026-12-02" }
]
```

`repasses.csv`, the PSP's settlement report, in US format, paid two days later:

```csv
id,charge,gross,fee,net,available_on
po_9001,ch_0001,100.00,4.38,95.62,2026-12-03
po_9002,ch_0002,250.00,10.37,239.63,2026-12-03
po_9003,ch_0003,80.00,4.00,76.00,2026-12-04
```

## Reading the files

JSON rows go through `fromRecords`; the CSV through `fromCsv`, taking the **net** amount, which is what reaches your account. The report's own `fee` column is not trusted: confere checks it.

```ts
const sales = fromRecords<Sale>(
  JSON.parse(read("vendas.json").toString("utf8")),
  { id: "pedido", amount: "valor", date: "data", reference: "cobranca" },
  { source: "ledger", currency: "BRL" },
);

const payouts = fromCsv<"id" | "charge" | "gross" | "fee" | "net" | "available_on">(
  read("repasses.csv"),
  {
    id: "id",
    amount: (row) => toMinor(row.net, "BRL", { locale: "en-US" }),
    date: "available_on",
    reference: "charge",
  },
  { source: "psp", currency: "BRL" },
);
```

## Reconciling

The PSP keeps the charge id, so the fee rule runs first with `sameReference: true`: it only pairs a sale with the payout of the same charge. `ReferenceRule` runs next and reports what has the same charge but does not close with the fee:

```ts
const fees = new FeeRule({ percent: 3.99, fixed: 39, sameReference: true, toleranceDays: 2 });

const reconciler = new Reconciler({ rules: [fees, new ReferenceRule()] });
const report = reconciler.run(sales, payouts);
```

The fee is `round(amount × 3.99 / 100) + 39`, half-up by default: R$ 250,00 pays `998 + 39 = 1037`. Every match carries it:

```ts
report.matches.map((match) => match.explainedDifference);
// [{ amount: 438, reason: "fee" }, { amount: 1037, reason: "fee" }]
```

```text
✓ ped-101 (ledger · R$100.00 · 2026-12-01) matched
  → fee matched it with po_9001 (psp): amount minus a fee of 438 (minor units) matches, 2 day(s) apart (window ±2 days)
```

## Reading the result

- `ped-101` and `ped-102` matched, with R$ 14,75 of fees explained.
- `ped-103` was charged R$ 4,00 instead of R$ 3,58: the PSP's fee is not the one in your contract.

  ```text
  ✗ ped-103 (ledger · R$80.00 · 2026-12-02) did not match
    • fee: no transaction on the other side with the same reference and the amount after the fee
    → amount_mismatch with po_9003 (psp): same reference "ch_0003", but amounts differ: 8000 vs 7600 BRL (minor units)
  ```

- `ped-104` was never paid out: `missing_external`.

## Variations

- **No charge id in the report**: drop `sameReference`; the rule then pairs by net amount within `toleranceDays`, and reports `ambiguous` when two sales could be the same payout.
- **One payout for many sales**: see [Payouts in batches](./payouts.md).
- **Pix with a fee**: `presets.pix({ fee: { percent: 0.99 } })` sets up both orders for you.
