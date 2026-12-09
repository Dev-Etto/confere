import type { Messages } from "./texts.js";

export const ES: Messages = {
  invalidLocale: (locales, locale) =>
    `locale debe ser ${new Intl.ListFormat("es", { type: "disjunction" }).format(locales.map((value) => JSON.stringify(value)))}, se recibió ${JSON.stringify(locale)}.`,
};
