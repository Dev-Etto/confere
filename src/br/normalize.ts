const WHITESPACE = /\s/g;
const NOT_DIGIT = /\D/g;
const LEADING_ZEROS = /^0+/;

/**
 * Normalizes a Pix `txid` or end-to-end ID (`E2E`) for comparison: removes
 * every space, including inside the id, and converts to uppercase, as bank
 * statements often print them.
 *
 * @param reference - The id as printed.
 * @returns The id without spaces, in uppercase.
 *
 * @example
 * ```ts
 * normalizePixId(" e1234 5678 "); // "E12345678"
 * ```
 */
export function normalizePixId(reference: string): string {
  return reference.replace(WHITESPACE, "").toUpperCase();
}

/**
 * Normalizes a boleto "nosso número" for comparison: keeps only the digits
 * and drops leading zeros, so `"00123/4567-8"` and `"12345678"` match. Banks
 * print it with different separators and padding.
 *
 * @param reference - The "nosso número" as printed.
 * @returns Its digits without leading zeros.
 *
 * @example
 * ```ts
 * normalizeNossoNumero("00123/4567-8"); // "12345678"
 * ```
 */
export function normalizeNossoNumero(reference: string): string {
  return reference.replace(NOT_DIGIT, "").replace(LEADING_ZEROS, "");
}
