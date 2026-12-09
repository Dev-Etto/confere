# Boleto with a CNAB return file ("Boleto com retorno CNAB")

You issue boletos and the bank sends back a CNAB "arquivo de retorno" every day, with one line per boleto that changed: registered, rejected, paid. This recipe matches the paid ones with your boletos by "nosso número", lists the ones that are not paid, and shows how a boleto paid late with interest is reported.

Example: [`examples/boleto-cnab`](../../examples/boleto-cnab), with an anonymized Itaú CNAB 400 file.

## The input

`boletos.csv`, the boletos your system issued. It stores the "nosso número" without leading zeros:

```csv
nota;nosso_numero;sacado;valor;vencimento
NF-2001;1001;Cliente Itau Um;150,00;30/11/2026
NF-2002;1002;Cliente Itau Dois;80,00;15/12/2026
NF-2003;1003;Cliente Itau Tres;120,00;20/11/2026
NF-2004;1004;Cliente Itau Quatro;50,00;20/12/2026
```

`retorno.ret`, the bank's CNAB 400 return file: `NF-2001` paid (occurrence `06`), `NF-2002` registered (`02`), `NF-2003` paid in a notary's office with R$ 3,60 of interest (`08`), `NF-2004` rejected (`03`).

## Reading the files

`fromCnab` keeps only the paid boletos, as transactions with the "nosso número" as reference and the credit date as date. `parseCnab` returns every line, so the others can be listed:

```ts
const retorno = read("retorno.ret");
const paid = fromCnab(retorno, { source: "bank" });
const notPaid = parseCnab(retorno).filter((record) => !record.settled);
```

The layout (`itau-400`) is picked from the bank code in the header. For a bank confere does not ship, see [How to add a bank](../cnab.md#how-to-add-a-bank).

## Reconciling

`presets.boleto()` matches by "nosso número" with `normalizeNossoNumero`, which keeps only the digits and drops leading zeros, so `1001` matches the file's `00001001`. Boletos settle in D+1 after their date, so with the due date as the transaction date and the file's date as `asOf`, a boleto not due yet is pending:

```ts
const reconciler = new Reconciler(presets.boleto());
const report = reconciler.run(boletos, paid, { asOf: "2026-12-03" });
```

```text
1 matched · 3 breaks · unexplained: R$373.60

Type                Source  ID          Date          Amount  Reason
amount_mismatch     ledger  NF-2003     2026-11-20  R$120.00  same reference "1003", but amounts differ: 12000 vs 12360 BRL (minor units)
amount_mismatch     bank    00001003:4  2026-12-03  R$123.60  same reference "1003", but amounts differ: 12000 vs 12360 BRL (minor units)
pending_settlement  ledger  NF-2002     2026-12-15   R$80.00  not on the external (right) side yet, but still within the settlement term: …
pending_settlement  ledger  NF-2004     2026-12-20   R$50.00  not on the external (right) side yet, but still within the settlement term: …
```

## Reading the result

- `NF-2001` matched.
- `NF-2003` was paid late: the payer paid R$ 123,60 for a R$ 120,00 boleto. confere reports the difference instead of hiding it; the file says why, in the record kept in `original`:

  ```ts
  const lateBoleto = paid.find((txn) => txn.reference === "00001003");
  lateBoleto?.original?.interestAmount; // 360
  ```

- `NF-2002` and `NF-2004` are not due yet, so they are pending. The return file says more, and `parseCnab` shows it:

  ```text
  NF-2002: entrada confirmada (registered, not paid yet) on 2026-12-01
  NF-2004: entrada rejeitada (rejected by the bank) on 2026-12-01
  ```

  `NF-2004` will never be paid until it is issued again.

## Variations

- **The bank deducts its fee from the credit**: `presets.boleto({ fee: { fixed: 250 } })` matches a ledger that records the net amount. The fee is also in `original.feeAmount`.
- **Match by your own number**: `fromCnab(file, { source: "bank", reference: (record) => record.seuNumero })`, with a `ReferenceRule` instead of the preset.
- **CNAB 240**: the same code reads it; the line width picks the format. See [docs/cnab.md](../cnab.md).
