import type { Txn } from "#model";

/**
 * Turns a reference into the form both sides are compared in, e.g. trimmed
 * and uppercased, or only its digits.
 */
export type ReferenceNormalizer = (reference: string) => string;

/** How a rule normalizes references: not at all, trim and uppercase, or your own function. */
export type NormalizeOption = boolean | ReferenceNormalizer;

const unchanged: ReferenceNormalizer = (reference) => reference;
const trimAndUppercase: ReferenceNormalizer = (reference) => reference.trim().toUpperCase();

/** Throws a `TypeError` unless `normalize` is a boolean or a function. */
export function normalizerOf(rule: string, normalize: unknown): ReferenceNormalizer {
  if (typeof normalize === "function") {
    return normalize as ReferenceNormalizer;
  }

  if (typeof normalize !== "boolean") {
    throw new TypeError(`${rule}: "normalize" must be a boolean or a function, got ${typeof normalize}.`);
  }

  return normalize ? trimAndUppercase : unchanged;
}

/** An empty reference, also after normalizing, counts as no reference. */
export function referenceOf(txn: Txn<unknown>, normalizer: ReferenceNormalizer): string | undefined {
  const reference = txn.reference === undefined ? undefined : normalizer(txn.reference);
  return reference === "" ? undefined : reference;
}
