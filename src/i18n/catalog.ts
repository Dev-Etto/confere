import { getLocale } from "./state.js";
import type { Locale } from "./state.js";

/** Messages of one module: texts and functions that build texts. */
export type Catalog = Readonly<Record<string, unknown>>;

/** The same messages in every {@link Locale}. */
export type Translations<Messages extends Catalog> = Readonly<Record<Locale, Messages>>;

interface RegisteredCatalog {
  readonly name: string;
  readonly translations: Translations<Catalog>;
}

const registry: RegisteredCatalog[] = [];

/**
 * Messages that follow the current locale: each property reads the catalog of
 * {@link getLocale} when it is used, so call sites stay `HINTS.name(...)`.
 */
export function translated<Messages extends Catalog>(name: string, translations: Translations<Messages>): Messages {
  registry.push({ name, translations });
  const keys = Object.keys(translations.en);
  const properties = keys.map((key) => [key, { enumerable: true, get: () => translations[getLocale()][key] }]);

  return Object.defineProperties({}, Object.fromEntries(properties)) as Messages;
}

/** Every catalog created so far, for the tests that check the translations are complete. */
export function registeredCatalogs(): readonly RegisteredCatalog[] {
  return registry;
}
