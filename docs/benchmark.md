# Benchmark

```bash
npm run bench              # 10 thousand, 100 thousand and 1 million transactions
npm run bench -- 250000    # other sizes
```

The script (`scripts/benchmark.js`) builds the library, generates the same data on every run (a seeded generator) and reconciles it with the default rules (`ReferenceRule`, then `AmountDateRule` with a ±1 day window). For each ledger transaction, the bank has:

- the same reference (70%);
- no reference, the same amount a day later (20%);
- the same reference and a different amount (5%);
- nothing (5%).

It times each stage of the pipeline with the `progress` events, `explain()` of 1000 transactions (including the first call, which indexes the report) and `toTable()` of the report.

## Results

Node.js v22.23.4 · Apple M5 · 10 cores · 16 GB:

| Ledger    | Bank    | Total   | Stages                                                                | explain() ×1000 | toTable |
| --------: | ------: | ------: | --------------------------------------------------------------------- | --------------: | ------: |
| 10,000    | 9,533   | 39 ms   | dedupe 17 ms · reference 16 ms · amount-date 4 ms · classify 0 ms     | 22 ms           | 3 ms    |
| 100,000   | 95,027  | 334 ms  | dedupe 158 ms · reference 131 ms · amount-date 40 ms · classify 1 ms  | 177 ms          | 23 ms   |
| 1,000,000 | 949,909 | 4522 ms | dedupe 1906 ms · reference 2098 ms · amount-date 478 ms · classify 5 ms | 2627 ms       | 296 ms  |

The dedupe stage includes validating every transaction and sorting each side into its canonical order. Every stage is O(n) or O(n log n): what grows faster than the input at 1 million is the cost of Maps and Sets with millions of keys and of the garbage collector. `npm run bench` gives Node.js 8 GB of heap (`--max-old-space-size=8192`) for the 1 million run.

## What the benchmark changed

- `formatMoney` keeps one `Intl.NumberFormat` per locale and currency: creating one cost far more than formatting, and `toTable` of 100 thousand breaks went from 231 ms to 24 ms.
- Validation and dedupe build their messages only when there is an error or a duplicate.
- `toTable` measured its columns with `Math.max(...cells)`, which ran out of stack with more than about 100 thousand rows.
- `toMinor` with a locale keeps the separators it reads from `Intl` per locale and currency: it was 32 times slower than without one, which made `fromCsv` and `parseOfx` take about 2 s per 100 thousand lines.
- Valid dates are checked once, and `match` and `break` events are not emitted when nobody listens.
