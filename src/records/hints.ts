import { translated } from "#i18n";
import { PT_BR } from "./hints.pt-br.js";
import { ES } from "./hints.es.js";

const EN = {
  noCurrency:
    'fromRecords: no currency. Map a "currency" column, or pass { currency } in the options when every record has the same one.',
  noSource: 'fromRecords: "source" must be a non-empty string, e.g. { source: "bank" }.',
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const HINTS = translated("records.hints", { en: EN, "pt-BR": PT_BR, es: ES });
