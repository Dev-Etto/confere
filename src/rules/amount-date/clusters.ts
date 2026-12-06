import type { Txn } from "../../model/index.js";

/** A transaction with its date as a day number, for window arithmetic. */
export interface Dated<T> {
  readonly txn: Txn<T>;
  readonly day: number;
}

/** Transactions connected by overlapping date windows: every one has a candidate in it. */
export interface Cluster<TLeft, TRight> {
  readonly left: readonly Dated<TLeft>[];
  readonly right: readonly Dated<TRight>[];
}

/** How the transactions of one `currency + amount` group split up. */
export interface Clustering<TLeft, TRight> {
  readonly clusters: readonly Cluster<TLeft, TRight>[];
  readonly lonelyLeft: readonly Dated<TLeft>[];
  readonly lonelyRight: readonly Dated<TRight>[];
}

/** The closest transaction outside the window, and how far it is. */
export interface NearMiss<T> {
  readonly entry: Dated<T>;
  readonly distance: number;
}

interface OpenCluster<TLeft> {
  readonly left: Dated<TLeft>[];
  readonly start: number;
  end: number;
}

/** Sorts by date; the sort is stable, so ties keep their input order. */
export function sortByDay<T>(entries: readonly Dated<T>[]): Dated<T>[] {
  return [...entries].sort((a, b) => a.day - b.day);
}

function midpoint(low: number, high: number): number {
  return Math.floor((low + high) / 2);
}

/** Binary search over entries sorted by day: index of the first one for which `isPast` holds. */
function firstIndex(entries: readonly Dated<unknown>[], isPast: (day: number) => boolean): number {
  let low = 0;
  let high = entries.length;

  while (low < high) {
    const middle = midpoint(low, high);
    const passed = isPast(entries[middle]?.day ?? Number.POSITIVE_INFINITY);
    low = passed ? low : middle + 1;
    high = passed ? middle : high;
  }

  return low;
}

/** Index range `[start, end)` of the sorted entries within `tolerance` days of `day`. */
function windowOf(entries: readonly Dated<unknown>[], day: number, tolerance: number) {
  return {
    start: firstIndex(entries, (other) => other >= day - tolerance),
    end: firstIndex(entries, (other) => other > day + tolerance),
  };
}

/**
 * Splits a group into clusters of transactions linked by overlapping windows.
 *
 * Both sides must be sorted by day. Left windows only move forward, so one
 * pass is enough: a window that starts before the current cluster ends shares
 * a candidate with it. O(n log n), never all against all.
 */
export function clusterByWindow<TLeft, TRight>(
  left: readonly Dated<TLeft>[],
  right: readonly Dated<TRight>[],
  tolerance: number,
): Clustering<TLeft, TRight> {
  const open: OpenCluster<TLeft>[] = [];
  const lonelyLeft: Dated<TLeft>[] = [];

  for (const entry of left) {
    const { start, end } = windowOf(right, entry.day, tolerance);
    const current = open.at(-1);

    if (start === end) {
      lonelyLeft.push(entry);
      continue;
    }

    if (current !== undefined && start < current.end) {
      current.left.push(entry);
      current.end = end;
      continue;
    }

    open.push({ left: [entry], start, end });
  }

  return {
    clusters: open.map((cluster) => ({ left: cluster.left, right: right.slice(cluster.start, cluster.end) })),
    lonelyLeft,
    lonelyRight: uncovered(right, open),
  };
}

function uncovered<T>(entries: readonly Dated<T>[], clusters: readonly OpenCluster<unknown>[]): Dated<T>[] {
  const gaps = clusters.map((cluster, index) => entries.slice(clusters[index - 1]?.end ?? 0, cluster.start));
  return gaps.flat().concat(entries.slice(clusters.at(-1)?.end ?? 0));
}

/** For an entry with no candidate, the closest one on the other side; ties go to the earlier date. */
export function nearestOutside<T>(entries: readonly Dated<T>[], day: number, tolerance: number): NearMiss<T> | undefined {
  const { start } = windowOf(entries, day, tolerance);
  const before = entries[start - 1];
  const after = entries[start];

  if (before === undefined) {
    return after && { entry: after, distance: after.day - day };
  }

  if (after === undefined || day - before.day <= after.day - day) {
    return { entry: before, distance: day - before.day };
  }

  return { entry: after, distance: after.day - day };
}
