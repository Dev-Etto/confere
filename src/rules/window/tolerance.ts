import { HINTS } from "../hints.js";

/** Same day only, unless a rule is told otherwise. */
export const DEFAULT_TOLERANCE_DAYS = 0;

/** Throws a `TypeError` unless `toleranceDays` is a non-negative integer. */
export function assertToleranceDays(rule: string, toleranceDays: number): void {
  if (!Number.isSafeInteger(toleranceDays) || toleranceDays < 0) {
    throw new TypeError(HINTS.invalidTolerance(rule, toleranceDays));
  }
}
