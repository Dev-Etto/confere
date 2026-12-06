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

| Code                                                    | Summary                                     |
| ------------------------------------------------------- | ------------------------------------------- |
| [`CONFERE_FLOAT_AMOUNT`](#confere_float_amount)         | An amount is not an integer                 |
| [`CONFERE_UNSAFE_AMOUNT`](#confere_unsafe_amount)       | An amount is outside the safe integer range |
| [`CONFERE_INVALID_CURRENCY`](#confere_invalid_currency) | A currency is not a valid ISO 4217 code     |
| [`CONFERE_INVALID_DATE`](#confere_invalid_date)         | A date is not a valid `YYYY-MM-DD` date     |
| [`CONFERE_DUPLICATE_ID`](#confere_duplicate_id)         | Two transactions in a source share an `id`  |
| [`CONFERE_RULE_CONTRACT`](#confere_rule_contract)       | A rule did not place every transaction once |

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
