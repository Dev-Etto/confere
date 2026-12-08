# Reading CSV files

`confere/csv` reads CSV files with no dependencies, the way banks, PSPs and spreadsheets export them.

```ts
import { readFileSync } from "node:fs";
import { fromCsv, parseCsv } from "confere/csv";
import { toMinor } from "confere/br";
```

## `parseCsv`: records as text

```ts
parseCsv("data;valor\n01/12/2026;1.234,56\n");
// [{ data: "01/12/2026", valor: "1.234,56" }]
```

| Option      | Default                              | What it does                                                               |
| ----------- | ------------------------------------ | -------------------------------------------------------------------------- |
| `delimiter` | detected among `;`, tab, `,` and `|` | The field separator. A tie between `;` and `,` goes to `;` (`1;10,50`).    |
| `quote`     | `"`                                  | The quote character. A quote inside a quoted field is written twice.       |
| `header`    | `true`                               | `true` reads the names from the first line; a list names headerless files. |
| `encoding`  | `"utf-8"`                            | For bytes: `"utf-8"` or `"latin1"` (also covers Windows-1252).             |
| `skipLines` | `0`                                  | Lines to skip before the header, e.g. the account details of a bank export. |

Quoted fields may hold the delimiter, line breaks and doubled quotes. Blank lines are skipped, column names are trimmed and values are kept as they are.

## `fromCsv`: straight to transactions

`fromCsv` is `parseCsv` followed by `fromRecords`. Values are text, so convert the amount (and the date, when it is not `YYYY-MM-DD`) in the mapping:

```ts
const bank = fromCsv<"Data" | "Documento" | "Valor">(
  readFileSync("extrato.csv"),
  {
    id: "Documento",
    amount: (row) => toMinor(row.Valor),
    date: (row) => row.Data.split("/").reverse().join("-"),
  },
  { source: "bank", currency: "BRL", encoding: "latin1", skipLines: 2 },
);
```

An American export with a currency column:

```ts
import { toMinor } from "confere";

const psp = fromCsv<"id" | "created" | "amount" | "currency">(
  readFileSync("charges.csv"),
  {
    id: "id",
    amount: (row) => toMinor(row.amount, row.currency, { locale: "en-US" }),
    date: "created",
    currency: "currency",
  },
  { source: "psp" },
);
```

Passing the column names as a type argument gives autocomplete and checks the mapping's column names at compile time.

## Errors

Every problem with the file is a `ConfereError` with the code [`CONFERE_INVALID_CSV`](./errors.md#confere_invalid_csv) and the line of the file:

```
ConfereError [CONFERE_INVALID_CSV]: line 12 has 4 fields, but the header has 5.
Check the delimiter, and quote values that contain it.
```

When the mapping throws, `fromCsv` rethrows the error with the line it came from, keeping its code: `toMinor("abc")` on line 3 becomes `CONFERE_INVALID_MONEY_TEXT` with the message `line 3: ...`.
