# Languages

confere writes its messages in English by default, and in Brazilian Portuguese or Latin American Spanish on request: errors, the reasons of matches and breaks, `explain()` and the report outputs.

Error codes (`CONFERE_*`), rule names (`reference`, `amount-date`...) and break types (`missing_external`...) are never translated, so code that checks them works in any language.

## For everything

```ts
import { setLocale } from "confere";

setLocale("pt-BR"); // or "es"
```

## For one call

```ts
const report = confere(ledger, bank, { locale: "pt-BR" });
const reconciler = new Reconciler({ ...presets.pix(), locale: "pt-BR" });

explain(report, "pay_123", { locale: "pt-BR" })?.text;
// ✗ pay_123 (ledger · R$ 100,00 · 2026-12-03) não conciliou
//   • reference: a referência "E123" não foi encontrada do outro lado
//   → missing_external: nenhuma regra encontrou esta transação no lado externo (direita)

toTable(report, { locale: "pt-BR" });
// 1 conciliada · 1 divergência · sem explicação: R$ 100,00
```

The reasons are written when the reconciliation runs and stored in the report, so a report keeps the language of its run. `explain()` and the outputs translate their own words and format amounts in the matching locale (`R$ 100,00` in `pt-BR`, `R$100.00` in `en`, `BRL 100.00` in `es`, formatted as `es-419`). The outputs take any BCP 47 locale: `pt-*` labels in Portuguese, `es-*` in Spanish, `en-*` in English, and others keep the current language. The CLI follows `--locale`.

## Adding a language

Each module keeps its English messages in `hints.ts`, `reasons.ts` or `texts.ts`, and the translation next to it (`hints.pt-br.ts`). The translation is typed by the English messages, so a missing message or a different parameter is a compile error, and `src/i18n/i18n.test.ts` checks that every message exists in every language. To add one, add it to `Locale` in `src/i18n/state.ts` and write the translation file of each module.
