import type { Break, BreakType, Match, Rejection, Report, Txn, TxnRef } from "#model";
import { ExplanationStatus, Side } from "./explanation.js";

type Verdict =
  | { readonly status: typeof ExplanationStatus.Matched; readonly rule: string; readonly reason: string }
  | {
      readonly status: typeof ExplanationStatus.Break;
      readonly breakType: BreakType;
      readonly reason: string;
      readonly expectedSettlement?: string;
    };

/** Where one transaction was placed in the report. */
export type Placement = Verdict & {
  readonly txn: Txn<unknown>;
  readonly side: Side;
  readonly counterparts: readonly TxnRef[];
};

/** Lookups over one report, built once so explaining every transaction stays O(n) overall. */
export interface ReportIndex {
  readonly byKey: ReadonlyMap<string, readonly Placement[]>;
  readonly byId: ReadonlyMap<string, readonly Placement[]>;
  readonly attempts: ReadonlyMap<string, readonly Rejection[]>;
}

const cache = new WeakMap<Report<unknown, unknown>, ReportIndex>();

/** JSON keeps `source` and `id` apart, so no pair of strings collides with another. */
export function keyOf(ref: TxnRef): string {
  return JSON.stringify([ref.source, ref.id]);
}

function refOf(txn: Txn<unknown>): TxnRef {
  return { source: txn.source, id: txn.id };
}

function addTo<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list === undefined) {
    map.set(key, [value]);
    return;
  }

  list.push(value);
}

function placementsOf(group: Match<unknown, unknown> | Break<unknown, unknown>, verdict: Verdict): Placement[] {
  const leftRefs = group.left.map(refOf);
  const rightRefs = group.right.map(refOf);
  const place = (side: Side, counterparts: readonly TxnRef[]) => (txn: Txn<unknown>) => ({
    ...verdict,
    txn,
    side,
    counterparts,
  });

  return [...group.left.map(place(Side.Left, rightRefs)), ...group.right.map(place(Side.Right, leftRefs))];
}

function placementsOfReport(report: Report<unknown, unknown>): Placement[] {
  const matched = report.matches.flatMap((match) =>
    placementsOf(match, { status: ExplanationStatus.Matched, rule: match.rule, reason: match.reason }),
  );
  const broken = report.breaks.flatMap((brk) =>
    placementsOf(brk, {
      status: ExplanationStatus.Break,
      breakType: brk.type,
      reason: brk.reason,
      ...(brk.expectedSettlement === undefined ? {} : { expectedSettlement: brk.expectedSettlement }),
    }),
  );

  return [...matched, ...broken];
}

function buildIndex(report: Report<unknown, unknown>): ReportIndex {
  const byKey = new Map<string, Placement[]>();
  const byId = new Map<string, Placement[]>();
  const attempts = new Map<string, Rejection[]>();

  for (const placement of placementsOfReport(report)) {
    addTo(byKey, keyOf(placement.txn), placement);
    addTo(byId, placement.txn.id, placement);
  }

  for (const rejection of report.rejections) {
    addTo(attempts, keyOf(rejection.txn), rejection);
  }

  return { byKey, byId, attempts };
}

/** Indexes the report on first use and reuses it after; the report is read-only, so it never goes stale. */
export function indexOf(report: Report<unknown, unknown>): ReportIndex {
  const cached = cache.get(report);
  if (cached !== undefined) {
    return cached;
  }

  const index = buildIndex(report);
  cache.set(report, index);
  return index;
}
