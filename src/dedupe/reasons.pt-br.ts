import type { Messages } from "./reasons.js";

export const PT_BR: Messages = {
  invalidFields: (fields) => `dedupe: "fields" deve ser uma lista com ${fields.join(", ")}.`,
  sameReference: (reference) => `mesma referência ${JSON.stringify(reference)}`,
  sameFields: (fields) => `mesmo(s) ${fields.join(", ")}`,
  duplicateOf: (label, original) =>
    `${label} que a txn ${JSON.stringify(original.id)} na origem ${JSON.stringify(original.source)}; ` +
    "a primeira ocorrência segue para a conciliação",
};
