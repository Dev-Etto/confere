import { HINTS } from "../hints.js";

/** Throws a `TypeError` unless `toleranceDays` is a non-negative integer. */
export function assertToleranceDays(rule: string, toleranceDays: number): void {
  if (!Number.isSafeInteger(toleranceDays) || toleranceDays < 0) {
    throw new TypeError(HINTS.invalidTolerance(rule, toleranceDays));
  }
}
