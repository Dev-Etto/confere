import type { Txn } from "#model";

export const REASONS = {
  sameReference: (reference: string) => `same reference ${JSON.stringify(reference)}`,
  sameFields: (fields: readonly string[]) => `same ${fields.join(", ")}`,
  duplicateOf: (label: string, original: Txn<unknown>) =>
    `${label} as txn ${JSON.stringify(original.id)} in source ${JSON.stringify(original.source)}; ` +
    "the first occurrence goes on to matching",
} as const;
