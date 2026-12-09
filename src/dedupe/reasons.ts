import type { Txn } from "#model";
import { translated } from "#i18n";
import { PT_BR } from "./reasons.pt-br.js";
import { ES } from "./reasons.es.js";

const EN = {
  invalidFields: (fields: readonly string[]) => `dedupe: "fields" must be an array of ${fields.join(", ")}.`,
  sameReference: (reference: string) => `same reference ${JSON.stringify(reference)}`,
  sameFields: (fields: readonly string[]) => `same ${fields.join(", ")}`,
  duplicateOf: (label: string, original: Txn<unknown>) =>
    `${label} as txn ${JSON.stringify(original.id)} in source ${JSON.stringify(original.source)}; ` +
    "the first occurrence goes on to matching",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const REASONS = translated("dedupe.reasons", { en: EN, "pt-BR": PT_BR, es: ES });
