# Reading OFX files

`confere/ofx` reads OFX bank and credit card statements, version 1.x (SGML) and 2.x (XML), with no dependencies.

```ts
import { readFileSync } from "node:fs";
import { confere } from "confere";
import { fromOfx, parseOfx } from "confere/ofx";

const bank = fromOfx(readFileSync("extrato.ofx"), { source: "bank" });
const report = confere(ledger, bank, { toleranceDays: 1 });
```

## `fromOfx`: straight to transactions

| `Txn` field    | From the OFX                                                  |
| -------------- | ------------------------------------------------------------- |
| `id`           | `FITID`                                                       |
| `amount`       | `TRNAMT`, in minor units (credits positive, debits negative)  |
| `currency`     | the statement's `CURDEF`, or the transaction's own `CURRENCY` |
| `date`         | `DTPOSTED`, as `YYYY-MM-DD` (the bank's calendar day)         |
| `reference`    | `FITID`, or what the `reference` option returns              |
| `counterparty` | `NAME` (or `PAYEE` › `NAME`)                                  |
| `original`     | the whole transaction, with `type`, `memo`, `checkNumber`...  |

Banks sometimes repeat a `FITID`, and FITIDs are only unique within an account: choose the id when that happens. When your system stores another field of the bank, choose it as the reference:

```ts
fromOfx(file, { source: "bank", id: (transaction) => `${transaction.accountId}:${transaction.fitId}` });
```


```ts
fromOfx(file, { source: "bank", reference: (transaction) => transaction.referenceNumber });
```

## `parseOfx`: statements

`parseOfx` returns every statement of the file with its account (`bankId`, `branchId`, `accountId`, `type`), currency, transactions and ledger balance.

## Encoding

Bytes (`Buffer` or `Uint8Array`) are decoded with the encoding the header declares: `CHARSET:1252` and `ISO-8859-1` are Latin-1 (most Brazilian banks), `ENCODING:UTF-8` is UTF-8. A file that declares none is read as UTF-8 when it is valid UTF-8, and as Latin-1 otherwise. When a bank declares the wrong one, pass `{ encoding: "utf-8" }` or `{ encoding: "latin1" }`.

Banks that never close `<STMTTRN>` are read the same as the ones that do.

## Amounts and dates

Amounts may use a point or a comma as the decimal separator (`-12.90`, `-12,90`), as the OFX specification allows, and are converted to minor units without floating point. Dates keep the day the bank wrote (`20261201120000[-3:BRT]` is `2026-12-01`), with no time zone conversion.

Every problem with the file is a `ConfereError` with the line of the file: [`CONFERE_INVALID_OFX`](./errors.md#confere_invalid_ofx) for the structure, and the code of the money error for an amount the currency cannot hold (e.g. [`CONFERE_TOO_MANY_DECIMALS`](./errors.md#confere_too_many_decimals)).
