# Report outputs

A `Report` is a plain object. Three functions turn it into something people read, with amounts formatted by `formatMoney`:

```ts
import { confere, toCSV, toMarkdown, toTable } from "confere";

const report = confere(ledger, bank);

console.log(toTable(report)); // terminal
writeFileSync("breaks.csv", toCSV(report)); // spreadsheet for the finance team
await postComment(toMarkdown(report)); // pull request, Slack or e-mail
```

| Function     | Output                                                                                                           |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `toTable`    | A summary line and an aligned table with one line per transaction of each break.                                 |
| `toCSV`      | One line per transaction of each break, with the amount formatted and in minor units. CRLF line ends (RFC 4180). |
| `toMarkdown` | A summary table with the counts per break type, the unexplained amounts and a table of the breaks.               |

Every function takes `{ locale }` (default `"en-US"`, the same on every machine), and `{ language }` for labels in another language than the one of `locale`, e.g. `{ locale: "pt-BR", language: "en" }` for `R$ 1.234,56` with English labels. `toCSV` also takes `{ delimiter }`: use `";"` for spreadsheets in locales with a decimal comma.

```ts
toCSV(report, { locale: "pt-BR", delimiter: ";" });
```

```
1 matched · 4 breaks · unexplained: R$560.40 · $1,234.56

Type              Source  ID      Date           Amount  Reason
────────────────  ──────  ──────  ──────────  ─────────  ──────────────────────────────────────────────────────────
amount_mismatch   ledger  pay_2   2026-12-02   R$250.50  same reference "E2", but amounts differ: 25050 vs 25000 BRL (minor units)
missing_external  ledger  pay_4   2026-12-04  $1,234.56  no rule found this transaction on the external (right) side
```

The CSV columns are `type`, `source`, `id`, `date`, `currency`, `amount`, `amount_minor`, `reference`, `counterparty`, `expected_settlement`, `reason` and `rule`.

For an audit, `include: "all"` writes the matched transactions after the breaks, with `type` `"matched"` and the `rule` that matched them. The columns are the same with or without matches, so a spreadsheet or a script that reads columns by position works with both:

```ts
toCSV(report, { include: "all" });
``` Text that a spreadsheet would run as a formula (starting with `=`, `+`, `-` or `@`) is prefixed with `'`.
