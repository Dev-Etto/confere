import type { Txn } from "#model";

/** Anything placed on a day number, for window arithmetic. */
export interface DayEntry {
  readonly day: number;
}

/** A transaction with its date as a day number. */
export interface Dated<T> extends DayEntry {
  readonly txn: Txn<T>;
}

/** Entries connected by overlapping date windows: every one has a candidate in it. */
export interface Cluster<TLeft extends DayEntry, TRight extends DayEntry> {
  readonly left: readonly TLeft[];
  readonly right: readonly TRight[];
}

/** How the entries of one key split up. */
export interface Clustering<TLeft extends DayEntry, TRight extends DayEntry> {
  readonly clusters: readonly Cluster<TLeft, TRight>[];
  readonly lonelyLeft: readonly TLeft[];
  readonly lonelyRight: readonly TRight[];
}

/** The closest entry outside the window, and how far it is. */
export interface NearMiss<T extends DayEntry> {
  readonly entry: T;
  readonly distance: number;
}

interface OpenCluster<TLeft> {
  readonly left: TLeft[];
  readonly start: number;
  end: number;
}

/** Sorts by date; the sort is stable, so ties keep their input order. */
export function sortByDay<T extends DayEntry>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => a.day - b.day);
}

function midpoint(low: number, high: number): number {
  return Math.floor((low + high) / 2);
}

/** Binary search over entries sorted by day: index of the first one for which `isPast` holds. */
function firstIndex(entries: readonly DayEntry[], isPast: (day: number) => boolean): number {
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
export function windowOf(entries: readonly DayEntry[], day: number, tolerance: number) {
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
export function clusterByWindow<TLeft extends DayEntry, TRight extends DayEntry>(
  left: readonly TLeft[],
  right: readonly TRight[],
  tolerance: number,
): Clustering<TLeft, TRight> {
  const open: OpenCluster<TLeft>[] = [];
  const lonelyLeft: TLeft[] = [];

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

function uncovered<T>(entries: readonly T[], clusters: readonly OpenCluster<unknown>[]): T[] {
  const gaps = clusters.map((cluster, index) => entries.slice(clusters[index - 1]?.end ?? 0, cluster.start));
  return gaps.flat().concat(entries.slice(clusters.at(-1)?.end ?? 0));
}

/** For an entry with no candidate, the closest one on the other side; ties go to the earlier date. */
export function nearestOutside<T extends DayEntry>(entries: readonly T[], day: number, tolerance: number): NearMiss<T> | undefined {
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
