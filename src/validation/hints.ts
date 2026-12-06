/**
 * How-to-fix hints used in validation errors.
 *
 * Kept apart from the validation logic so messages can be reviewed and
 * translated in one place.
 */
export const HINTS = {
  minorUnits: "confere works in minor units: R$ 10,50 must be 1050.",
  parseAmount:
    "Check how the amount was parsed: amounts must be integers in the currency's minor unit (e.g. cents).",
  safeRange:
    `Amounts must be between ${Number.MIN_SAFE_INTEGER} and ${Number.MAX_SAFE_INTEGER}. ` +
    "A value this large is usually a conversion bug, such as multiplying by 100 twice.",
  currency: 'Use the three-letter ISO 4217 code in uppercase, e.g. "BRL", "USD" or "EUR".',
  date: 'Use a real calendar date with no time or time zone, e.g. "2026-12-03".',
  uniqueId:
    "Each id must be unique within its source. Use a unique field (e.g. the primary key " +
    "or the statement line number), or remove the copy before reconciling.",
} as const;
