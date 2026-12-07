/** Throws a `TypeError` unless `toleranceDays` is a non-negative integer. */
export function assertToleranceDays(rule: string, toleranceDays: number): void {
  if (!Number.isSafeInteger(toleranceDays) || toleranceDays < 0) {
    throw new TypeError(`${rule}: "toleranceDays" must be a non-negative integer, got ${String(toleranceDays)}.`);
  }
}
