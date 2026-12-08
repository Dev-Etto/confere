import type { Messages } from "./texts.js";

export const PT_BR: Messages = {
  invalidLocale: (locales, locale) =>
    `locale deve ser ${locales.map((value) => JSON.stringify(value)).join(" ou ")}, recebeu ${JSON.stringify(locale)}.`,
};
