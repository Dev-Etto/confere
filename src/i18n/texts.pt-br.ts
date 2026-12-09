import type { Messages } from "./texts.js";

export const PT_BR: Messages = {
  invalidLocale: (locales, locale) =>
    `locale deve ser ${new Intl.ListFormat("pt-BR", { type: "disjunction" }).format(locales.map((value) => JSON.stringify(value)))}, recebeu ${JSON.stringify(locale)}.`,
};
