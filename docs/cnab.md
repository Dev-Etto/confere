# Reading CNAB return files

`confere/br` reads the CNAB 240 and CNAB 400 return files ("arquivo de retorno" of "cobrança") that banks send about the boletos a company issued, with no dependencies.

```ts
import { readFileSync } from "node:fs";
import { Reconciler } from "confere";
import { fromCnab, parseCnab, presets } from "confere/br";
```

## `fromCnab`: paid boletos as transactions

`fromCnab` keeps only the boletos that were paid ("títulos liquidados") and turns each one into a `Txn` in BRL:

| `Txn` field    | From the file                                                       |
| -------------- | ------------------------------------------------------------------- |
| `id`           | `nossoNumero:line`, e.g. `"12345670000000101:3"`                     |
| `amount`       | The amount paid ("valor pago"), in centavos                          |
| `date`         | The credit date; the occurrence date when the bank sends no credit date |
| `reference`    | The "nosso número" (or what the `reference` option returns)          |
| `counterparty` | The payer's name, when the layout has it                             |
| `original`     | The whole `CnabRecord`                                               |

```ts
const bank = fromCnab(readFileSync("retorno.ret"), { source: "bank" });
const report = new Reconciler(presets.boleto({ settlementDays: 1 })).run(boletos, bank, { asOf: "2026-12-07" });
```

`presets.boleto()` compares the "nosso número" with `normalizeNossoNumero`, so `"1234567/0000000101"` in your database matches `"12345670000000101"` in the file. When you would rather match by the number your company gave the boleto, pick another field:

```ts
fromCnab(file, { source: "bank", reference: (record) => record.seuNumero });
```

The amount is the gross amount the payer paid. The bank's fee and the net credit are in `original.feeAmount` and `original.netAmount`, and a `fee` in `presets.boleto({ fee: { fixed: 250 } })` matches a ledger that records the net amount.

## `parseCnab`: every boleto

`parseCnab` returns one `CnabRecord` per boleto, paid or not, with amounts in centavos and dates as `YYYY-MM-DD`:

```ts
parseCnab(readFileSync("retorno.ret"));
// [{ line: 3, bank: "001", format: 240, layout: "febraban-240", occurrence: "06", settled: true,
//    nossoNumero: "12345670000000101", seuNumero: "NF-1001", paidAmount: 15000, netAmount: 14750,
//    feeAmount: 250, occurrenceDate: "2026-12-01", creditDate: "2026-12-02", ... }]
```

`settled` says whether the occurrence code is one of the layout's payment codes. A field the layout does not read, or that the bank left blank, is left out; a date of zeros means no date.

| Option     | Default    | What it does                                                                 |
| ---------- | ---------- | ---------------------------------------------------------------------------- |
| `layouts`  | none       | More layouts, tried before the built-in ones. See [How to add a bank](#how-to-add-a-bank). |
| `encoding` | `"latin1"` | For bytes: `"latin1"` (CNAB files are ASCII or Latin-1) or `"utf-8"`.         |

The width of the lines (240 or 400) tells the format, and the bank code in the header (positions 1-3 in CNAB 240, 77-79 in CNAB 400) picks the layout. The first line must be the header of a return file: a remessa file (the one sent to the bank) is rejected. Lines may end in CRLF or LF, and blank lines are skipped.

## Built-in layouts

| Layout         | Banks                                                                       | Paid ("liquidado") codes |
| -------------- | --------------------------------------------------------------------------- | ------------------------ |
| `febraban-240` | Banco do Brasil (001), Santander (033), Caixa (104), Bradesco (237), Itaú (341), Sicredi (748), Sicoob (756) | `06`, `17`               |
| `itau-400`     | Itaú (341)                                                                  | `06`, `07`, `08`         |
| `bradesco-400` | Bradesco (237)                                                              | `06`, `15`, `17`         |
| `santander-400` | Santander (033)                                                            | `06`, `07`, `08`, `15`, `17` |

- **`febraban-240`** reads the segments T and U at the positions of the FEBRABAN standard, which these banks follow. Codes: `06` liquidação, `17` liquidação após baixa or of a boleto not registered. The "nosso número" is the whole "identificação do título no banco" field (positions 38-57), and some banks fill it with more than the number: Itaú, for one, writes the carteira and a check digit around it. If your database keeps only the number, narrow the positions for your bank (see below) or match by `seuNumero`.
- **`itau-400`**: codes `06` liquidação normal, `07` liquidação parcial, `08` liquidação em cartório. The "nosso número" is the 8 digits at 63-70, and the amount paid is the "valor principal" (254-266). Itaú sends no net amount.
- **`bradesco-400`**: codes `06` liquidação normal, `15` liquidação em cartório, `17` liquidação após baixa. The "nosso número" is the 11 digits at 71-81, without the check digit at 82. Bradesco sends no payer name.
- **`santander-400`**: codes `06` liquidação normal, `07` liquidação por conta, `08` liquidação por saldo, `15` liquidação em cartório, `17` liquidação após baixa. The "nosso número" is the 8 digits at 63-70, with the check digit, and the error codes of a rejected instruction are at 137-145.

Banks change their files over time, and some send codes that only they use. When something does not match your file, check the bank's manual and adjust a layout as below.

## How to add a bank

A layout is plain data: where each field is, and which occurrence codes mean the boleto was paid. Pass it in `layouts`:

```ts
import type { CnabLayout } from "confere/br";

const myBank400: CnabLayout = {
  name: "my-bank-400",
  format: 400,
  banks: ["999"],
  segments: [
    {
      match: { 1: "1" },
      fields: {
        nossoNumero: [48, 62],
        occurrence: [109, 110],
        occurrenceDate: [111, 116],
        seuNumero: [117, 126],
        paidAmount: [254, 266],
        creditDate: [329, 336],
      },
    },
  ],
  settled: ["06"],
};

parseCnab(file, { layouts: [myBank400] });
```

The positions above only show the shape: copy the real ones from your bank's manual.

- **Positions** are `[start, end]`, counted from 1 and both included, as in the manuals.
- **`match`** says which lines a segment reads: the text at each position. `{ 8: "3", 14: "T" }` is a CNAB 240 detail of segment T; `{ 1: "1" }` is a CNAB 400 detail.
- **Several segments** make one record: the first starts it, and the next ones (the segment U after the T) add their fields. Lines no segment matches are skipped.
- **Field names** decide how a field is read: `occurrence`, `nossoNumero`, `seuNumero`, `companyReference`, `payerName`, `payerDocument` and `reasons` are text; `dueDate`, `occurrenceDate` and `creditDate` are dates, `DDMMYYYY` (8 positions) or `DDMMYY` (6, read as 20YY); `faceAmount`, `paidAmount`, `netAmount`, `feeAmount`, `interestAmount`, `discountAmount` and `rebateAmount` are amounts with two implied decimals. `occurrence` and `nossoNumero` are required, and `fromCnab` needs `paidAmount` and a date.
- **Layouts are checked** before reading, so a typo in a field name or a position past the end of the line is a `TypeError` that says where it is.

A bank that follows a built-in layout only needs a new name and bank code:

```ts
import { cnabLayouts } from "confere/br";

const inter: CnabLayout = { ...cnabLayouts.febraban240, name: "inter-240", banks: ["077"] };
```

And one that puts the "nosso número" elsewhere inside the FEBRABAN field can override that segment:

```ts
const [segmentT, ...otherSegments] = cnabLayouts.febraban240.segments;

const itau240: CnabLayout = {
  ...cnabLayouts.febraban240,
  name: "itau-240",
  banks: ["341"],
  segments: [{ ...segmentT, fields: { ...segmentT.fields, nossoNumero: [41, 48] } }, ...otherSegments],
};
```

Here `[41, 48]` is where Itaú's CNAB 240 manual puts the 8-digit number, after the carteira at 38-40; check it against your own file. Your layouts are tried before the built-in ones, so this one takes over Itaú's CNAB 240 files. If you write a layout for a bank, consider opening a pull request with it and an anonymized sample file.

## Errors

Every problem with the file is a `ConfereError` with the code [`CONFERE_INVALID_CNAB`](./errors.md#confere_invalid_cnab) and the line of the file:

```
ConfereError [CONFERE_INVALID_CNAB]: line 7: creditDate "31112026" is not a date.
CNAB dates are DDMMYYYY or DDMMYY, e.g. 01122026 or 011226; zeros mean no date.
```
