import { explain } from "#explain";
import type { Explanation } from "#explain";
import type { Break, Match, Report, Txn, TxnRef } from "#model";
import { TEXTS } from "./texts.js";

/** A transaction given to a matcher: its id, or `{ source, id }`. */
export type TxnLookup = string | TxnRef;

type Group = Match<unknown, unknown> | Break<unknown, unknown>;

const EXPLANATION_GAP = "\n\n";

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Checks the fields the matchers and their messages read, so a wrong value fails with a clear error. */
export function isReport(value: unknown): value is Report<unknown, unknown> {
  if (!isObject(value)) {
    return false;
  }

  return [value.matches, value.breaks, value.rejections].every(Array.isArray) && isObject(value.summary);
}

/** `"null"`, `"an array"` or the `typeof` of a value that is not a report. */
export function kindOf(value: unknown): string {
  if (value === null) {
    return "null";
  }

  return Array.isArray(value) ? "an array" : typeof value;
}

/** `"pay_1"`, or `"pay_1 (ledger)"` for a `{ source, id }`. */
export function labelOf(lookup: TxnLookup): string {
  return typeof lookup === "string" ? lookup : `${lookup.id} (${lookup.source})`;
}

function isTxn(lookup: TxnLookup): (txn: Txn<unknown>) => boolean {
  if (typeof lookup === "string") {
    return (txn) => txn.id === lookup;
  }

  return (txn) => txn.id === lookup.id && txn.source === lookup.source;
}

/** Whether the transaction is on either side of a match or a break. */
export function involves(group: Group, lookup: TxnLookup): boolean {
  return [...group.left, ...group.right].some(isTxn(lookup));
}

function refsOf(report: Report<unknown, unknown>, lookup: TxnLookup): TxnRef[] {
  const found = [...report.matches, ...report.breaks]
    .flatMap((group) => [...group.left, ...group.right])
    .filter(isTxn(lookup))
    .map(({ source, id }) => JSON.stringify([source, id]));

  return [...new Set(found)].map((key) => {
    const [source, id] = JSON.parse(key) as [string, string];
    return { source, id };
  });
}

/** What `explain()` says about every transaction with that id, one per source. */
export function describeTxn(report: Report<unknown, unknown>, lookup: TxnLookup): string {
  const refs = refsOf(report, lookup);
  if (refs.length === 0) {
    return TEXTS.notInReport(labelOf(lookup));
  }

  return refs.map((ref) => (explain(report, ref) as Explanation<unknown>).text).join(EXPLANATION_GAP);
}
