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
| `id`           | `FITID`; a repeated one gets `#2`, `#3`..., a missing one the date |
| `amount`       | `TRNAMT`, in minor units (credits positive, debits negative)  |
| `currency`     | the statement's `CURDEF`, or the transaction's own `CURRENCY` |
| `date`         | `DTPOSTED`, as `YYYY-MM-DD` (the bank's calendar day)         |
| `reference`    | `FITID` when no other transaction repeats it, or what the `reference` option returns |
| `counterparty` | `NAME` (or `PAYEE` › `NAME`)                                  |
| `original`     | the whole transaction, with `type`, `memo`, `checkNumber`...  |

The `FITID` should be unique, but banks repeat it: Caixa writes `0` or the document number for different transactions, and Nubank gives a card purchase, its IOF and an adjustment the same one. So the default id numbers a repeated `FITID` in the order of the file (`301836`, `301836#2`), a transaction with no `FITID` takes its date, and only a `FITID` that appears once is used as the reference. FITIDs are also only unique within an account, so combine fields for a file with several. When your system stores another field of the bank, choose it as the reference:

```ts
fromOfx(file, { source: "bank", id: (transaction) => `${transaction.accountId}:${transaction.fitId}` });
```


```ts
fromOfx(file, { source: "bank", reference: (transaction) => transaction.referenceNumber });
```

## `parseOfx`: statements

`parseOfx` returns every statement of the file with its account (`bankId`, `branchId`, `accountId`, `type`), currency, transactions and ledger balance.

## Encoding

Bytes (`Buffer` or `Uint8Array`) are read as UTF-8 when they are valid UTF-8, and as Latin-1 (Windows-1252) otherwise. The header is not trusted: Nubank, Inter, Sicredi and C6, among others, declare `CHARSET:1252` and write UTF-8, while real Windows-1252 text with accents is almost never valid UTF-8. To force one, pass `{ encoding: "utf-8" }` or `{ encoding: "latin1" }`.

Banks that never close `<STMTTRN>` are read the same as the ones that do.

## Amounts and dates

Amounts may use a point or a comma as the decimal separator (`-12.90`, `-12,90`), as the OFX specification allows, and are converted to minor units without floating point. Thousands separators are read when they differ from the decimal one (`6000.000,00`, `1 025,58`). A currency written as `BRC` is read as `BRL`. Dates keep the day the bank wrote (`20261201120000[-3:BRT]` is `2026-12-01`), with no time zone conversion.

Every problem with the file is a `ConfereError` with the line of the file: [`CONFERE_INVALID_OFX`](./errors.md#confere_invalid_ofx) for the structure, and the code of the money error for an amount the currency cannot hold (e.g. [`CONFERE_TOO_MANY_DECIMALS`](./errors.md#confere_too_many_decimals)).

## What banks write

The fixtures in `test/fixtures/ofx/` reproduce what banks were found to write, from OFX files published in open source projects and from issues of other OFX parsers. confere reads all of it:

| What the file has                                                        | Seen in                              | How confere reads it                       |
| ------------------------------------------------------------------------ | ------------------------------------ | ------------------------------------------ |
| `<DTASOF>00000000` or an unpadded date in the balance                    | Bradesco, Santander                  | leaves out the balance; it is optional     |
| "Saldo Anterior" / "Saldo do dia" lines: `0.00` with no `FITID`          | Banco do Brasil                      | skips them: no money moved                 |
| "SALDO DIA" with `<TRNAMT>            .  `                               | Caixa                                | skips it                                   |
| The same `FITID` for different transactions                              | Caixa, Banco do Brasil, Santander, Nubank | numbers them in `fromOfx` (`#2`, `#3`...) |
| No `FITID` at all                                                        | Itaú (older exports)                 | `fitId` is left out; `fromOfx` takes the date |
| `<CURDEF>BRC`                                                            | Santander, Sicredi                   | `BRL`                                      |
| `6000.000,00` for a million                                              | Santander                            | `600000000` minor units                    |
| `CHARSET:1252` with UTF-8 bytes, or `ENCODING: UTF - 8`                  | Nubank, Inter, Sicredi, C6           | UTF-8                                      |
| `[-03:EST]` or `[-3:GMT]` on Brazilian time                              | Itaú, Santander, Sicredi             | the date as written                        |
| Line breaks with CR only                                                 | Banco do Brasil (older exports)      | errors still name the right line           |

## Contributing a fixture

Every bank writes OFX a little differently, so fixtures from more banks make the parser better. An anonymized fixture is only useful if it keeps what makes the file hard to read:

- **Keep the bytes as they are.** Keep the original encoding (Latin-1 / Windows-1252 or UTF-8), the line endings and the decimal comma or point. An editor that saves as UTF-8 erases exactly what the fixture should test.
- **Keep the structure.** Unclosed tags, `PAYEE` instead of `NAME`, `REFNUM`, `CURRENCY` aggregates and several statements in one file are branches of the parser, not noise.
- **Rewrite what identifies people.** Change names, account and branch numbers, ids and amounts, but keep the number of digits and the format of `TRNAMT` and `DTPOSTED`, so the test stays realistic.
- **Name the file after its shape, not the bank**, e.g. `sgml-unclosed-comma-decimal.ofx`: a bank's name can be identifying even when the content is clean.

Add the file to `test/fixtures/ofx/` and a test in `src/ofx/ofx.test.ts` that asserts how many transactions were read and one representative amount. If the file shows a case the parser does not read, add it as a failing test together with the fix, in the same pull request.
