import { translated } from "./catalog.js";
import { PT_BR } from "./texts.pt-br.js";
import { ES } from "./texts.es.js";

const EN = {
  invalidLocale: (locales: readonly string[], locale: unknown) =>
    `locale must be ${new Intl.ListFormat("en", { type: "disjunction" }).format(locales.map((value) => JSON.stringify(value)))}, got ${JSON.stringify(locale)}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("i18n.texts", { en: EN, "pt-BR": PT_BR, es: ES });
