# confere

## 1.0.0-next.0

### Major Changes

- 37c7bc8: First stable release of confere, a deterministic and explainable financial reconciliation engine for Node.js:
  
  - `Reconciler` with reference, amount and date, fee and payout (N:1) rules, deduplication, D+N settlement terms and business calendars (`calendars.br()`).
  - `confere()` shortcut, `explain()` with near misses, and report outputs (`toTable`, `toCSV`, `toMarkdown`).
  - Money helpers with no floating point (`toMinor`, `formatMoney`) and typed record mapping (`fromRecords`).
  - `confere/br` (Pix and boleto presets, CNAB 240/400 return files), `confere/csv`, `confere/ofx`, `confere/testing` and the `confere` command line.
  - Messages in English and Brazilian Portuguese, errors with stable codes, ES modules with type declarations (CommonJS loads them with `require()` on Node.js 22.12+), and zero runtime dependencies.
