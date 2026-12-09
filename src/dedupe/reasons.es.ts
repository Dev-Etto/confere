import type { Messages } from "./reasons.js";

export const ES: Messages = {
  invalidFields: (fields) => `dedupe: "fields" debe ser un arreglo con ${fields.join(", ")}.`,
  sameReference: (reference) => `misma referencia ${JSON.stringify(reference)}`,
  sameFields: (fields) => `mismo(s) ${fields.join(", ")}`,
  duplicateOf: (label, original) =>
    `${label} que la txn ${JSON.stringify(original.id)} en el origen ${JSON.stringify(original.source)}; ` +
    "la primera ocurrencia pasa a la conciliación",
};
