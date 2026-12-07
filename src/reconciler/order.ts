import type { Txn } from "#model";

const BEFORE = -1;
const SAME = 0;
const AFTER = 1;

/** Compares by UTF-16 code units, not `localeCompare`, so the order never depends on the machine's locale. */
function compareText(a: string, b: string): number {
  if (a === b) {
    return SAME;
  }

  return a < b ? BEFORE : AFTER;
}

function compareTxns(a: Txn<unknown>, b: Txn<unknown>): number {
  return compareText(a.date, b.date) || compareText(a.source, b.source) || compareText(a.id, b.id);
}

/**
 * Sorts one side by date, then source, then id. `(source, id)` is unique on
 * each side, so the order is total and the report never depends on the
 * order of the input.
 */
export function canonicalOrder<T>(txns: readonly Txn<T>[]): Txn<T>[] {
  return [...txns].sort(compareTxns);
}
