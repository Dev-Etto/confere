import { translated } from "./catalog.js";
import { PT_BR } from "./texts.pt-br.js";

const EN = {
  invalidLocale: (locales: readonly string[], locale: unknown) =>
    `locale must be ${locales.map((value) => JSON.stringify(value)).join(" or ")}, got ${JSON.stringify(locale)}.`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("i18n.texts", { en: EN, "pt-BR": PT_BR });
