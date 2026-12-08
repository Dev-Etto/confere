# Payouts in batches, N:1 ("Repasse em lote")

The PSP pays card sales in D+1 business days, in one credit per day, minus 3.99%. Sales of Friday, Saturday and Sunday arrive together on Monday. The bank statement has the credits, mixed with everything else on the account.

`PayoutRule` groups the sales by the day they are expected to be paid, subtracts the fees and checks each group against one credit. It never searches for combinations of sales that happen to add up: see [docs/payouts.md](../payouts.md).

Example: [`examples/payouts`](../../examples/payouts).

## The input

`vendas.csv`, the PSP's sales (Friday 2026-12-04 to Thursday 2026-12-10):

```csv
id;valor;data
v-01;100,00;04/12/2026
v-02;50,00;05/12/2026
v-03;25,00;06/12/2026
v-04;300,00;08/12/2026
v-05;120,00;08/12/2026
v-06;60,00;09/12/2026
v-07;80,00;10/12/2026
```

`extrato.csv`, the bank's export, with two lines of account details before the header:

```csv
Conta corrente 12345-6 - Agencia 0001
Periodo: 01/12/2026 a 10/12/2026
Data;Historico;Documento;Valor
07/12/2026;REPASSE PSP EXEMPLO;REP-001;168,01
08/12/2026;PIX ENVIADO FORNECEDOR;DOC-777;-350,00
09/12/2026;REPASSE PSP EXEMPLO;REP-002;403,24
10/12/2026;REPASSE PSP EXEMPLO;REP-003;57,00
```

## Reading the files

`skipLines` skips the account details, and the description goes to `counterparty`:

```ts
const statement = fromCsv<"Data" | "Historico" | "Documento" | "Valor">(
  read("extrato.csv"),
  { id: "Documento", amount: (row) => toMinor(row.Valor), date: (row) => isoDate(row.Data), counterparty: "Historico" },
  { source: "bank", currency: "BRL", skipLines: 2 },
);
```

The settlement window groups **every** transaction it receives, so give it only what the PSP pays out. Here, the credits whose description starts with `REPASSE PSP`:

```ts
const payoutCredits = statement.filter((credit) => credit.counterparty?.startsWith("REPASSE PSP"));
```

## Reconciling

The same settlement term goes to the rule (to group the sales) and to the `Reconciler` (to tell a late payout from one that is not due yet, as of `asOf`):

```ts
const SETTLEMENT = { calendar: calendars.br(), days: 1 };

const payouts = new PayoutRule({ settlement: SETTLEMENT, fee: { percent: 3.99 } });
const reconciler = new Reconciler({ rules: [payouts], settlement: SETTLEMENT });
const report = reconciler.run(sales, payoutCredits, { asOf: "2026-12-10" });
```

```text
✓ v-01 (psp · R$100.00 · 2026-12-04) matched
  → payout matched it with REP-001 (bank): 3 transaction(s) expected on 2026-12-07 (D+1) add up to 17500 minus fees of 699 = 16801 (minor units), the amount of the credit, 0 day(s) apart (window ±0 days)
```

## Reading the result

- Friday to Sunday (`v-01`…`v-03`) matched `REP-001`, and Tuesday's two sales matched `REP-002`. Each match has every sale of the group on its left side, and the fees as its `explainedDifference`.
- Wednesday's sale should have paid R$ 57,61, but `REP-003` is R$ 57,00. The near miss says by how much:

  ```text
  ✗ v-06 (psp · R$60.00 · 2026-12-09) did not match
    • payout: near miss with REP-003 (bank): the 1 transaction(s) expected on 2026-12-10 add up to 6000 minus fees of 239 = 5761 (minor units), but the closest credit is 5700 BRL, a difference of 61
    → missing_external: …
  ```

- Thursday's sale is due on 2026-12-11, after `asOf`: `pending_settlement`, not an error.

## Variations

- **The PSP sends a payout id** (Stripe's `payout`, an acquirer's batch number): use `payoutId` instead of, or together with, `settlement`. See [docs/payouts.md](../payouts.md#by-payout-id).
- **Credits may arrive a day late**: `toleranceDays: 1` on the rule.
- **Other rules first**: put `ReferenceRule` (or `presets.pix()` rules) before `PayoutRule`, so the window only sees what is left.
