/**
 * Languages of confere's messages: errors, rule reasons, `explain()` and the
 * report outputs. Error codes, rule names and break types are never
 * translated, so code can rely on them in any language.
 *
 * Use the object for values (`Locale.PtBR`) and the type of the same name for
 * annotations (`locale: Locale`).
 */
export const Locale = {
  /** English, the default. */
  En: "en",
  /** Brazilian Portuguese. */
  PtBR: "pt-BR",
  /** Latin American Spanish. */
  Es: "es",
} as const;

/** One of the values of {@link Locale}: `"en"`, `"pt-BR"` or `"es"`. */
export type Locale = (typeof Locale)[keyof typeof Locale];
let current: Locale = Locale.En;

/**
 * The language of the messages, set by {@link setLocale}.
 *
 * @returns The current locale. Default: `"en"`.
 *
 * @example
 * ```ts
 * getLocale(); // "en"
 * ```
 */
export function getLocale(): Locale {
  return current;
}

/** Replaces the current locale; callers validate it first. */
export function replaceLocale(locale: Locale): void {
  current = locale;
}

