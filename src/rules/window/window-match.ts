import { toDayNumber } from "#dates";
import { BreakType } from "#model";
import type { ExplainedDifference, Txn } from "#model";
import { consume, createOutcome, refOf, toRuleResult } from "../outcome.js";
import type { Outcome } from "../outcome.js";
import type { RuleResult } from "../rule.js";
import { clusterByWindow, nearestOutside, sortByDay } from "./clusters.js";
import type { Cluster, Dated } from "./clusters.js";

/** What a matched pair records, besides the transactions. */
export interface PairVerdict {
  readonly reason: string;
  readonly explainedDifference?: ExplainedDifference;
}

/**
 * How a rule pairs transactions by a key within a date window. Both sides are
 * grouped by their key; within a group, overlapping windows form clusters.
 */
export interface WindowStrategy {
  readonly name: string;
  readonly toleranceDays: number;

  /** Key of a left transaction, or `undefined` to pass it on untouched. */
  leftKey(txn: Txn<unknown>): string | undefined;

  /** Key of a right transaction, or `undefined` to pass it on untouched. */
  rightKey(txn: Txn<unknown>): string | undefined;

  matched(left: Txn<unknown>, right: Txn<unknown>, daysApart: number): PairVerdict;
  ambiguous(leftCount: number, rightCount: number): string;
  nearMiss(candidate: Txn<unknown>, daysOutside: number): string;
  readonly notFound: string;
}

interface Group<TLeft, TRight> {
  readonly left: Dated<TLeft>[];
  readonly right: Dated<TRight>[];
}

function dated<T>(txn: Txn<T>): Dated<T> {
  return { txn, day: toDayNumber(txn.date) };
}

function txnsOf<T>(entries: readonly Dated<T>[]): Txn<T>[] {
  return entries.map((entry) => entry.txn);
}

function pairOf<TLeft, TRight>(cluster: Cluster<Dated<TLeft>, Dated<TRight>>) {
  const [left, ...moreLeft] = cluster.left;
  const [right, ...moreRight] = cluster.right;
  const isPair = left !== undefined && right !== undefined && moreLeft.length === 0 && moreRight.length === 0;

  return isPair ? { left, right } : undefined;
}

function groupFor<TLeft, TRight>(groups: Map<string, Group<TLeft, TRight>>, key: string): Group<TLeft, TRight> {
  const existing = groups.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const group: Group<TLeft, TRight> = { left: [], right: [] };
  groups.set(key, group);
  return group;
}

function groupByKey<TLeft, TRight>(
  strategy: WindowStrategy,
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): Map<string, Group<TLeft, TRight>> {
  const groups = new Map<string, Group<TLeft, TRight>>();

  for (const txn of left) {
    const key = strategy.leftKey(txn);
    if (key !== undefined) {
      groupFor(groups, key).left.push(dated(txn));
    }
  }

  for (const txn of right) {
    const key = strategy.rightKey(txn);
    if (key !== undefined) {
      groupFor(groups, key).right.push(dated(txn));
    }
  }

  return groups;
}

function settle<TLeft, TRight>(
  strategy: WindowStrategy,
  cluster: Cluster<Dated<TLeft>, Dated<TRight>>,
  outcome: Outcome<TLeft, TRight>,
): void {
  const left = txnsOf(cluster.left);
  const right = txnsOf(cluster.right);
  const pair = pairOf(cluster);

  consume(outcome, [...left, ...right]);

  if (pair === undefined) {
    outcome.breaks.push({
      type: BreakType.Ambiguous,
      left,
      right,
      reason: strategy.ambiguous(left.length, right.length),
    });
    return;
  }

  const verdict = strategy.matched(pair.left.txn, pair.right.txn, Math.abs(pair.left.day - pair.right.day));
  outcome.matches.push({ left, right, rule: strategy.name, ...verdict });
}

function reject(
  strategy: WindowStrategy,
  entry: Dated<unknown>,
  otherSide: readonly Dated<unknown>[],
  outcome: Outcome<unknown, unknown>,
): void {
  const txn = refOf(entry.txn);
  const miss = nearestOutside(otherSide, entry.day, strategy.toleranceDays);

  if (miss === undefined) {
    outcome.rejections.push({ rule: strategy.name, txn, reason: strategy.notFound });
    return;
  }

  outcome.rejections.push({
    rule: strategy.name,
    txn,
    candidate: refOf(miss.entry.txn),
    reason: strategy.nearMiss(miss.entry.txn, miss.distance - strategy.toleranceDays),
  });
}

function resolve<TLeft, TRight>(
  strategy: WindowStrategy,
  group: Group<TLeft, TRight>,
  outcome: Outcome<TLeft, TRight>,
): void {
  const left = sortByDay(group.left);
  const right = sortByDay(group.right);
  const { clusters, lonelyLeft, lonelyRight } = clusterByWindow(left, right, strategy.toleranceDays);

  for (const cluster of clusters) {
    settle(strategy, cluster, outcome);
  }

  for (const entry of lonelyLeft) {
    reject(strategy, entry, right, outcome);
  }

  for (const entry of lonelyRight) {
    reject(strategy, entry, left, outcome);
  }
}

/**
 * Pairs transactions with the same key whose dates are within the window.
 * One on each side → match; more on either side → `ambiguous` break; none →
 * passed on with a rejection naming the nearest candidate outside the window.
 * O(n log n): grouped by key, windows found by binary search.
 */
export function matchInWindows<TLeft, TRight>(
  strategy: WindowStrategy,
  left: readonly Txn<TLeft>[],
  right: readonly Txn<TRight>[],
): RuleResult<TLeft, TRight> {
  const outcome = createOutcome<TLeft, TRight>();

  for (const group of groupByKey(strategy, left, right).values()) {
    resolve(strategy, group, outcome);
  }

  return toRuleResult(outcome, left, right);
}
