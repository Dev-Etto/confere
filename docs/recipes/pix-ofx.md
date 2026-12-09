# Pix × OFX statement ("Pix × extrato OFX")

Your system records each Pix charge with its end-to-end id. The bank's OFX statement has one credit per Pix, but the id is not always there: some banks write it in the memo, some write only "PIX RECEBIDO", and the credit may be posted the next day.

This recipe reads both files, matches by end-to-end id first and by amount and date when the bank left the id out, and explains what is left.

Example: [`examples/pix-ofx`](../../examples/pix-ofx).

## The input

`cobrancas.csv`, exported by your system:

```csv
pedido;txid;cliente;valor;pago_em
pix-001;E12345678202612011030PIX00000001;Ana Souza;150,00;01/12/2026
pix-002;E12345678202612011415PIX00000002;Bruno Lima;89,90;01/12/2026
pix-003;E12345678202612020900PIX00000003;Carla Dias;45,00;02/12/2026
pix-004;E12345678202612021730PIX00000004;Diego Alves;200,00;02/12/2026
```

`extrato.ofx`, from the bank: four credits, `150.00` with the id of `pix-001` in the memo, `89.90` on the next day with no id, `40.00` with the id of `pix-003`, and a `1000.00` TED.

## Reading the files

The CSV uses Brazilian formats, so the mapping converts the amount with `toMinor` and the date to `YYYY-MM-DD`:

```ts
const charges = fromCsv<"pedido" | "txid" | "cliente" | "valor" | "pago_em">(
  read("cobrancas.csv"),
  {
    id: "pedido",
    amount: (row) => toMinor(row.valor),
    date: (row) => isoDate(row.pago_em),
    reference: "txid",
    counterparty: "cliente",
  },
  { source: "ledger", currency: "BRL" },
);
```

`fromOfx` uses the `FITID` as the reference by default. Here the end-to-end id is inside the memo, so the `reference` option pulls it out, and returns `undefined` when the bank did not write it:

```ts
const END_TO_END_ID = /E\d{20}[A-Za-z0-9]{11}/;

const endToEndId = (transaction: OfxTransaction): string | undefined =>
  END_TO_END_ID.exec(transaction.memo ?? "")?.[0];

const statement = fromOfx(read("extrato.ofx"), { source: "bank", reference: endToEndId });
```

## Reconciling

`presets.pix()` runs `PixRule` (by id, ignoring spaces and case) and then `AmountDateRule` for what the ids did not match: no id on one side, or a `txid` on one side and the end-to-end ID on the other. `toleranceDays: 1` accepts a credit posted the day after the payment. Pix settles in D+0, so with `asOf` a charge missing from the statement is a `missing_external` break, not a pending one:

```ts
const reconciler = new Reconciler(presets.pix({ toleranceDays: 1 }));
const report = reconciler.run(charges, statement, { asOf: "2026-12-03" });

console.log(toTable(report));
```

```text
2 matched · 3 breaks · unexplained: R$1,285.00

Type              Source  ID            Date            Amount  Reason
amount_mismatch   ledger  pix-003       2026-12-02     R$45.00  same reference "E1234…003", but amounts differ: 4500 vs 4000 BRL (minor units)
amount_mismatch   bank    202612020002  2026-12-02     R$40.00  same reference "E1234…003", but amounts differ: 4500 vs 4000 BRL (minor units)
missing_external  ledger  pix-004       2026-12-02    R$200.00  no rule found this transaction on the external (right) side; it should have settled by 2026-12-02 (D+0), …
missing_internal  bank    202612030001  2026-12-03  R$1,000.00  no rule found this transaction on the internal (left) side
```

(References and reasons shortened here.)

## Reading the result

- `pix-001` matched by id.
- `pix-002` matched by amount and date, and `explain()` says why the id did not help:

  ```text
  ✓ pix-002 (ledger · R$89.90 · 2026-12-01) matched
    • pix: reference "E12345678202612011415PIX00000002" not found on the other side
    → amount-date matched it with 202612020001 (bank): same amount and currency, 1 day(s) apart (window ±1 days)
  ```

- `pix-003` has the same id on both sides but a different amount: a partial payment, or a typo on one side. confere never treats it as matched.
- `pix-004` never arrived, and the TED is money your system does not know about.

## Variations

- **The PSP charges a fee on each Pix**: `presets.pix({ fee: { percent: 0.99 } })` also matches the credit net of the fee. See [PSP with fees](./psp-fees.md).
- **The bank sends a CSV instead of OFX**: read it with `fromCsv`, as in [Payouts in batches](./payouts.md).
- **Latin-1 files**: `fromOfx` follows the `CHARSET` of the header; pass `{ encoding: "latin1" }` when the bank declares it wrong. See [docs/ofx.md](../ofx.md).
