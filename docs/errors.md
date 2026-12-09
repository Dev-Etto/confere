# Errors

Every error confere throws is a `ConfereError` with a stable `code`. Messages may change or be translated, but codes never change, so handle errors by code:

```ts
import { ConfereError, ErrorCode } from "confere";

try {
  // ...
} catch (error) {
  if (error instanceof ConfereError && error.code === ErrorCode.FloatAmount) {
    // handle it
  }
}
```

Each message says what happened, how to fix it and links to the matching section below:

```
ConfereError [CONFERE_FLOAT_AMOUNT]: amount 10.5 (txn "pay_123") is not an integer.
confere works in minor units: R$ 10,50 must be 1050.
Docs: https://github.com/Dev-Etto/confere/blob/main/docs/errors.md#confere_float_amount
```

| Code                                                            | Summary                                           |
| --------------------------------------------------------------- | ------------------------------------------------- |
| [`CONFERE_FLOAT_AMOUNT`](#confere_float_amount)                 | An amount is not an integer                       |
| [`CONFERE_UNSAFE_AMOUNT`](#confere_unsafe_amount)               | An amount is outside the safe integer range       |
| [`CONFERE_INVALID_CURRENCY`](#confere_invalid_currency)         | A currency is not a valid ISO 4217 code           |
| [`CONFERE_INVALID_DATE`](#confere_invalid_date)                 | A date is not a valid `YYYY-MM-DD` date           |
| [`CONFERE_DUPLICATE_ID`](#confere_duplicate_id)                 | Two transactions in a source share an `id`        |
| [`CONFERE_RULE_CONTRACT`](#confere_rule_contract)               | A rule did not place every transaction once       |
| [`CONFERE_TOO_MANY_DECIMALS`](#confere_too_many_decimals)       | A value has more decimals than its currency       |
| [`CONFERE_INVALID_MONEY_TEXT`](#confere_invalid_money_text)     | A money text cannot be read as an amount          |
| [`CONFERE_AMBIGUOUS_MONEY_TEXT`](#confere_ambiguous_money_text) | A money text can be read two ways without locale |
| [`CONFERE_INVALID_CSV`](#confere_invalid_csv)                   | A CSV cannot be read                              |
| [`CONFERE_INVALID_TXN`](#confere_invalid_txn)                   | A transaction has the wrong shape                 |
| [`CONFERE_SHARED_SOURCE`](#confere_shared_source)               | The same source is on both sides                  |
| [`CONFERE_INVALID_OFX`](#confere_invalid_ofx)                   | An OFX file cannot be read                        |
| [`CONFERE_INVALID_CNAB`](#confere_invalid_cnab)                 | A CNAB return file cannot be read                 |

## CONFERE_FLOAT_AMOUNT

**Cause:** a transaction's `amount` is not an integer, or is not a number at all (e.g. the string `"1050"`). confere works in the currency's minor unit (e.g. cents), so amounts are always integers. This avoids floating-point errors such as `0.1 + 0.2 !== 0.3`.

**Example:**

```ts
{ id: "pay_123", amount: 10.5, currency: "BRL", /* ... */ }
```

**Fix:** convert the amount to the minor unit. R$ 10,50 is `1050`:

```ts
{ id: "pay_123", amount: 1050, currency: "BRL", /* ... */ }
```

When the source has decimal strings (e.g. `"10.50"`), parse them without going through a float, for example by removing the decimal separator.

## CONFERE_UNSAFE_AMOUNT

**Cause:** a transaction's `amount` is larger than `Number.MAX_SAFE_INTEGER` (or smaller than `Number.MIN_SAFE_INTEGER`), or is `NaN` or `Infinity`. Beyond that range, JavaScript numbers lose precision and two different amounts can compare as equal.

**Example:**

```ts
{ id: "pay_123", amount: 2 ** 53, currency: "BRL", /* ... */ }
```

**Fix:** check the conversion to the minor unit: a value this large is usually a bug, such as multiplying by 100 twice. Valid amounts must satisfy `Number.isSafeInteger(amount)`.

## CONFERE_INVALID_CURRENCY

**Cause:** a transaction's `currency` is not a three-letter ISO 4217 code in uppercase.

**Example:**

```ts
{ id: "pay_123", amount: 1050, currency: "R$", /* ... */ }
{ id: "pay_124", amount: 1050, currency: "brl", /* ... */ }
```

**Fix:** use the ISO 4217 code, in uppercase: `"BRL"`, `"USD"`, `"EUR"`.

```ts
{ id: "pay_123", amount: 1050, currency: "BRL", /* ... */ }
```

## CONFERE_INVALID_DATE

**Cause:** a transaction's `date` is not a valid calendar date in `YYYY-MM-DD` format. confere compares dates without time or time zone, so a full timestamp or a local format is rejected, and so is a date that does not exist (e.g. `2026-02-30`).

**Example:**

```ts
{ id: "pay_123", date: "03/12/2026", /* ... */ }
{ id: "pay_124", date: "2026-12-03T10:00:00Z", /* ... */ }
```

**Fix:** convert the date to `YYYY-MM-DD` in the time zone that matters for the reconciliation (usually the bank's):

```ts
{ id: "pay_123", date: "2026-12-03", /* ... */ }
```

## CONFERE_DUPLICATE_ID

**Cause:** two transactions in the same source have the same `id`. confere uses the `id` to identify a transaction in matches, breaks and explanations, so it must be unique within each source.

**Example:**

```ts
[
  { id: "pay_123", source: "ledger", amount: 1050 /* ... */ },
  { id: "pay_123", source: "ledger", amount: 2000 /* ... */ },
];
```

**Fix:** use a field that is unique in the source as the `id` (e.g. the database primary key or the statement line number). If the same record really appears twice, remove the copy before reconciling.

## CONFERE_RULE_CONTRACT

**Cause:** a rule broke the `Rule` contract. Every transaction a rule receives must end up in exactly one of `matches`, `breaks`, `left` or `right`. The rule named in the message lost a transaction, returned one twice, or returned one it did not receive. Without this check, the report would silently disagree with the input.

**Example:**

```ts
class LossyRule extends Rule {
  readonly name = "lossy";

  match(left, right) {
    // drops every left transaction it does not match
    return { matches: [], breaks: [], rejections: [], left: [], right };
  }
}
```

**Fix:** make the rule return every transaction it did not consume in `left` or `right`, and put each consumed one in a single match or break. A good pattern is to track consumed transactions in a `Set` and filter the input with it, keeping the input order.

## CONFERE_TOO_MANY_DECIMALS

**Cause:** `toMinor` received a value with more decimal places than the currency has in ISO 4217 (2 for BRL and USD, 0 for JPY, 3 for BHD). Rounding it would silently change the amount, so confere refuses. Float arithmetic is the usual source: `0.1 + 0.2` is `0.30000000000000004`.

**Example:**

```ts
toMinor(0.1 + 0.2, "BRL");
toMinor("10.555", "BRL");
toMinor("1.5", "JPY");
```

**Fix:** convert each value before doing arithmetic, and add the minor units, which are exact integers:

```ts
toMinor(0.1, "BRL") + toMinor(0.2, "BRL"); // 30
```

If the source really has extra precision (e.g. a unit price), round it explicitly, with the rule your business uses, before calling `toMinor`. Trailing zeros are fine: `toMinor("100.00", "JPY")` is `100`.

## CONFERE_INVALID_MONEY_TEXT

**Cause:** `toMinor` received a text it cannot read as an amount, or a value that is neither a number nor a text. confere drops currency symbols, letters and spaces, and then expects digits with an optional sign (`-` before or after) and well-formed separators. A text that does not fit is rejected instead of guessed.

**Example:**

```ts
toMinor("R$ abc", "BRL");
toMinor("1,2,3", "BRL"); // thousands groups must have three digits
toMinor("--10", "BRL");
toMinor("12.5", "BRL", { locale: "pt-BR" }); // "." groups thousands in pt-BR
```

**Fix:** pass the amount as written by the source, with `{ locale }` when it follows a locale's format:

```ts
toMinor("R$ 1.234,56", "BRL", { locale: "pt-BR" }); // 123456
toMinor("-1,234.56", "USD"); // -123456
```

## CONFERE_AMBIGUOUS_MONEY_TEXT

**Cause:** `toMinor` received a text with a single `.` or `,` followed by exactly three digits, and no `locale`. `"1.234"` is 1234 in pt-BR but 1.234 in en-US, and confere does not guess.

**Example:**

```ts
toMinor("1.234", "BRL");
toMinor("1,234", "USD");
```

**Fix:** pass the locale the text is written in:

```ts
toMinor("1.234", "BRL", { locale: "pt-BR" }); // 123400
toMinor("1,234", "USD", { locale: "en-US" }); // 123400
toMinor("1.234", "BHD", { locale: "en-US" }); // 1234
```

## CONFERE_INVALID_CSV

**Cause:** `parseCsv` or `fromCsv` (from `confere/csv`) could not read the file. The message says the line:

- a line has a different number of fields than the header, usually because of the wrong delimiter or an unquoted value that contains it;
- a quoted field is never closed, or has text after its closing quote;
- a column name appears twice in the header;
- the bytes are not valid UTF-8 (the file is in another encoding);
- the mapping of `fromCsv` threw an error that is not a `ConfereError` (it is kept as the `cause`).

**Example:**

```ts
parseCsv("data;valor\n01/12/2026;10,00;extra\n");
// line 2 has 3 fields, but the header has 2.
```

**Fix:** check the line in the file. Pass the `delimiter` when the detection picks the wrong one, quote values that contain the delimiter (`"Pix; Ana"`), and write a quote inside a quoted field twice (`"say ""hi"""`). Files exported by Excel or by Brazilian banks are often Latin-1:

```ts
parseCsv(readFileSync("extrato.csv"), { encoding: "latin1", delimiter: ";" });
```

## CONFERE_INVALID_OFX

**Cause:** `parseOfx` or `fromOfx` (from `confere/ofx`) could not read the file. The message says the line:

- the file has no bank (`STMTRS`) or credit card (`CCSTMTRS`) statement, e.g. it is an HTML error page;
- a statement has no `CURDEF`, or a transaction (`STMTTRN`) has no `FITID`, `TRNTYPE`, `DTPOSTED` or `TRNAMT`;
- a date does not start with `YYYYMMDD`, or an amount is not a decimal like `-12.90` or `-12,90`.

**Example:**

```
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>02/12/2026
```

**Fix:** export the file again from the bank. When the bank's file is wrong, report it to the bank, or fix the line before reading it. An amount with more decimals than the currency allows keeps its own code, [`CONFERE_TOO_MANY_DECIMALS`](#confere_too_many_decimals), with the line in the message.

## CONFERE_INVALID_CNAB

**Cause:** `parseCnab` or `fromCnab` (from `confere/br`) could not read a CNAB return file. The message says the line:

- the file is empty;
- a line is not 240 or 400 characters wide, or has a different width from the first line (a cut or hand-edited file, or a UTF-8 file read as Latin-1);
- the first line is not the header of a return file ("retorno"), e.g. it is a remessa file;
- no layout reads the bank code of the header;
- a segment U comes with no segment T before it;
- an amount has something other than digits, or a date does not exist;
- `fromCnab` found a paid boleto with no amount paid, or with no credit or occurrence date.

**Example:**

```ts
parseCnab(readFileSync("retorno.ret"));
// no CNAB 400 layout reads bank "748". Layouts for CNAB 400: itau-400, bradesco-400, santander-400.
```

**Fix:** check the line in the file. For a bank confere does not ship, pass a layout with its positions, as in [How to add a bank](./cnab.md#how-to-add-a-bank):

```ts
parseCnab(readFileSync("retorno.ret"), { layouts: [sicredi400] });
```

A file saved as UTF-8 needs `{ encoding: "utf-8" }`: accented letters take two bytes there, and the lines come out too wide when read as Latin-1.

## CONFERE_INVALID_TXN

**Cause:** a transaction is not an object, its `id` or `source` is missing, empty or not a string, or its `reference` or `counterparty` is something other than a string (e.g. a number read from a spreadsheet).

**Example:**

```ts
{ id: 123, source: "ledger", amount: 1050, currency: "BRL", date: "2026-12-03" }
{ id: "pay_1", source: "ledger", amount: 1050, currency: "BRL", date: "2026-12-03", reference: 987 }
```

**Fix:** convert the fields to text when building the transactions: `String(row.id)`, `String(row.txid)`. `fromRecords` does it for numeric ids and leaves out `null` references.

## CONFERE_SHARED_SOURCE

**Cause:** a `source` name appears on both sides of `run` (or `confere`). Each side is a different origin, such as your system and the bank, and a shared name makes transactions with the same id impossible to tell apart, also in `explain()`. Passing the same array on both sides causes it too.

**Example:**

```ts
confere(fromCsv(ledgerCsv, mapping, { source: "csv" }), fromCsv(bankCsv, mapping, { source: "csv" }));
```

**Fix:** give each side its own source name, e.g. `"ledger"` and `"bank"`.
