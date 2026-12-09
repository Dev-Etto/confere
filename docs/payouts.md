# Payouts in batches (N:1)

A PSP or card acquirer rarely deposits sale by sale. It pays one credit on the bank statement for many sales, minus its fees. `PayoutRule` matches that credit (right side) with the sales it pays (left side).

Finding which sales add up to a credit is the [subset-sum problem](https://en.wikipedia.org/wiki/Subset_sum_problem): with a few hundred sales there are more combinations than atoms in the universe, and several of them may close the sum by chance. So `PayoutRule` **never searches for subsets**. It forms the groups first, from data you trust, and only checks their sums.

## Two ways to form the groups

### By payout id

When the PSP tells you which payout paid each sale (Stripe's `payout`, an acquirer's settlement batch number), give the rule a `payoutId` reader. Transactions with the same id and currency are one payout:

```ts
import { PayoutRule } from "confere";

interface PspSale {
  payoutId?: string;
}

const payouts = new PayoutRule({
  payoutId: {
    left: (sale) => (sale.original as PspSale | undefined)?.payoutId,
    right: (credit) => credit.reference,
  },
  fee: { percent: 3.99 },
});
```

A single function reads both sides. Use `{ left, right }` when the id lives in different places on each side, as above.

| What the rule finds for one payout id                 | Result                                    |
| ----------------------------------------------------- | ----------------------------------------- |
| One credit equal to the net total of the transactions | match, with the fees as the explained difference |
| One credit with another amount                        | `amount_mismatch` break                   |
| More than one credit                                  | `ambiguous` break                         |
| Transactions on one side only                         | passed on to the next rule, with a rejection |

> Two transactions of one source with the same `reference` are duplicates, so keep the payout id of the **sales** out of their `reference`: put it in `original` and read it from there.

### By settlement window

When there is no payout id, give the rule the PSP's settlement term. Every left transaction is expected to be paid out on its date plus `days` business days (D+N) on `calendar`. All the transactions of one currency expected on the same day are one group, and its net total must equal one credit within `toleranceDays` of that day:

```ts
import { calendars, PayoutRule } from "confere";

const payouts = new PayoutRule({
  settlement: { calendar: calendars.br(), days: 1 },
  toleranceDays: 1,
  fee: { percent: 3.99 },
});
```

With D+1, the sales of Friday, Saturday and Sunday are all expected on Monday, so they form one group.

| What the rule finds for one group                               | Result                                    |
| --------------------------------------------------------------- | ----------------------------------------- |
| One credit equal to the net total, within the window            | match                                     |
| More than one credit, or more than one group, closing the same sum within the window | `ambiguous` break: the rule never guesses |
| No credit with the net total in the window                      | passed on, with a rejection naming the closest credit |
| More transactions than `maxGroupSize`                           | passed on unchecked, with a rejection     |

The window grouping takes **every** left transaction that reaches the rule, so give it only what the PSP pays out: run it on the PSP's transactions, or after the rules that match the rest (e.g. `ReferenceRule` for Pix). A group that is missing a sale, or has one too many, does not close and is passed on.

With both `payoutId` and `settlement`, the transactions with an id are grouped by id and only the ones without an id are grouped by window.

## The net total

The net total of a group is the sum of its amounts minus the fee of each sale. The fee is computed exactly as in `FeeRule` (no float error), from `fee: { percent, fixed, rounding }` or from a `FeeRule` you already have. It is charged on positive amounts only: refunds are netted without a fee.

A match records the total fees as its `explainedDifference`:

```ts
report.matches[0]?.explainedDifference; // { amount: 350, reason: "fees" }
```

## Options

| Option          | Default  | What it does                                                                    |
| --------------- | -------- | ------------------------------------------------------------------------------- |
| `payoutId`      | none     | Reads the payout id: one function for both sides, or `{ left, right }`          |
| `settlement`    | none     | `{ calendar, days }`: when sales are paid out, to group the ones without an id   |
| `toleranceDays` | `0`      | Calendar days the credit may be from the expected payout date                   |
| `fee`           | no fee   | A `FeeRule`, or its `percent`, `fixed` and `rounding`                           |
| `maxGroupSize`  | no limit | Largest group checked by window; larger ones are passed on                      |

Give a `payoutId`, a `settlement` or both; anything else throws a `TypeError`.

### Group size

The rule only adds numbers, so a big group is not slow, and a sum that closes to the centavo does not happen by chance: by default there is no limit. A store that sells by card every day can have thousands of sales in one Monday payout (Friday, Saturday and Sunday together). Set `maxGroupSize` to stop at a size you consider suspicious, e.g. when a wrong settlement term could gather unrelated transactions; larger groups are then passed on with a rejection.

## Explaining a payout

`explain()` shows how each group added up, for matches, breaks and near misses. From the [golden scenario](../test/golden/psp-payouts/input.json):

```text
✓ sale_fri (psp · R$100.00 · 2026-12-04) matched
  → payout matched it with bank_3 (bank): 3 transaction(s) expected on 2026-12-07 (D+1) add up to 17500 minus fees of 350 = 17150 (minor units), the amount of the credit, 0 day(s) apart (window ±0 days)
```

```text
✗ sale_wed_1 (psp · R$60.00 · 2026-12-09) did not match
  • payout: near miss with bank_6 (bank): the 2 transaction(s) expected on 2026-12-10 add up to 7500 minus fees of 150 = 7350 (minor units), but the closest credit is 7300 BRL, a difference of 50
  • amount-date: no transaction with the same amount and currency on the other side
  → missing_external: no rule found this transaction on the external (right) side
```

```text
✗ sale_3 (psp · R$80.00 · 2026-12-02) did not match
  → amount_mismatch with bank_2 (bank): payout "PO-2": 1 transaction(s) add up to 8000 minus fees of 160 = 7840, but the credit is 7800 BRL (minor units), a difference of 40
```

The credit's explanation lists the first ten transactions of the payout and counts the rest; the whole list is in `counterparts`.

## Where to put it

Run the rules from the strongest evidence to the weakest. A typical order:

```ts
const reconciler = new Reconciler({
  rules: [new ReferenceRule(), payouts, new AmountDateRule({ toleranceDays: 1 })],
});
```
