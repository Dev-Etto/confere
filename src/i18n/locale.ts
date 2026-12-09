import { getLocale, Locale, replaceLocale } from "./state.js";
import { TEXTS } from "./texts.js";

const LOCALES: ReadonlySet<unknown> = new Set(Object.values(Locale));
const LANGUAGE = /^(?<language>[a-z]{2,3})(?:-|$)/i;
const LANGUAGES: Readonly<Record<string, Locale>> = { en: Locale.En, pt: Locale.PtBR, es: Locale.Es };

/** Throws a `TypeError` unless `locale` is one of {@link Locale}. */
export function assertLocale(locale: unknown): asserts locale is Locale {
  if (!LOCALES.has(locale)) {
    throw new TypeError(TEXTS.invalidLocale(Object.values(Locale), locale));
  }
}

/**
 * Sets the language of the messages confere writes from now on: errors, rule
 * reasons in reports, `explain()` and the report outputs. Reconcilers,
 * `explain()` and the outputs can also take a `locale` of their own.
 *
 * @param locale - `"en"` (default), `"pt-BR"` or `"es"`.
 * @throws TypeError if the locale is not supported.
 *
 * @example
 * ```ts
 * setLocale("pt-BR");
 * explain(report, "pay_123")?.text;
 * // ✗ pay_123 (ledger · R$ 100,00 · 2026-12-03) não conciliou
 * ```
 */
export function setLocale(locale: Locale): void {
  assertLocale(locale);
  replaceLocale(locale);
}

/** Runs `task` with messages in `locale` (the current one when `undefined`), then restores the previous locale. */
export function withLocale<Result>(locale: Locale | undefined, task: () => Result): Result {
  if (locale === undefined) {
    return task();
  }

  assertLocale(locale);
  const previous = getLocale();
  replaceLocale(locale);
  try {
    return task();
  } finally {
    replaceLocale(previous);
  }
}

const FORMATTING: Readonly<Record<Locale, string>> = { en: "en-US", "pt-BR": "pt-BR", es: "es-419" };

/** The BCP 47 locale amounts are formatted in when the messages are in `locale`. */
export function formattingLocaleOf(locale: Locale): string {
  return FORMATTING[locale];
}

/**
 * The message locale of a BCP 47 formatting locale: `"pt-BR"` and `"pt-PT"`
 * give `"pt-BR"`, `"es-MX"` gives `"es"`, `"en-US"` gives `"en"`, and a language with no translation
 * keeps the current locale.
 */
export function messageLocaleOf(formatting: string): Locale {
  const language = LANGUAGE.exec(formatting)?.groups?.language?.toLowerCase() ?? "";
  return LANGUAGES[language] ?? getLocale();
}
