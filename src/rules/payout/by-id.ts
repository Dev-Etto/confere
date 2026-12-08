import { BreakType } from "#model";
import type { Txn } from "#model";
import { consume, refOf } from "../outcome.js";
import type { Outcome } from "../outcome.js";
import { payoutMatch } from "./payout-match.js";
import { REASONS } from "./reasons.js";
import { totalsOf } from "./totals.js";
import type { FeeOf } from "./totals.js";

/** Reads the payout id of a transaction; `undefined` means it has none. */
export type PayoutIdReader = (txn: Txn<unknown>) => string | undefined;

/** What grouping by payout id needs from the rule. */
export interface IdContext {
  readonly rule: string;
  readonly feeOf: FeeOf;
}

/** A transaction with the payout id read from it. */
export interface WithPayoutId<T> {
  readonly txn: Txn<T>;
  readonly payoutId: string;
}

/** One side split into transactions with a payout id and transactions without one. */
export interface PayoutIdSplit<T> {
  readonly withId: WithPayoutId<T>[];
  readonly withoutId: Txn<T>[];
}

const NO_ID = "";

/** An empty id counts as no id; with no reader, no transaction has one. */
export function splitByPayoutId<T>(txns: readonly Txn<T>[], payoutIdOf: PayoutIdReader | undefined): PayoutIdSplit<T> {
  const split: PayoutIdSplit<T> = { withId: [], withoutId: [] };

  for (const txn of txns) {
    const payoutId = payoutIdOf?.(txn) ?? NO_ID;
    if (payoutId === NO_ID) {
      split.withoutId.push(txn);
      continue;
    }

    split.withId.push({ txn, payoutId });
  }

  return split;
}

interface IdGroup<TLeft, TRight> {
  readonly payoutId: string;
  readonly left: Txn<TLeft>[];
  readonly right: Txn<TRight>[];
}

function groupFor<TLeft, TRight>(
  groups: Map<string, IdGroup<TLeft, TRight>>,
  txn: Txn<unknown>,
  payoutId: string,
): IdGroup<TLeft, TRight> {
  const key = JSON.stringify([txn.currency, payoutId]);
  const existing = groups.get(key);
  if (existing !== undefined) {
    return existing;
  }

  const group: IdGroup<TLeft, TRight> = { payoutId, left: [], right: [] };
  groups.set(key, group);
  return group;
}

function addSide(
  groups: Map<string, IdGroup<unknown, unknown>>,
  entries: readonly WithPayoutId<unknown>[],
  sideOf: (group: IdGroup<unknown, unknown>) => Txn<unknown>[],
): void {
  for (const { txn, payoutId } of entries) {
    sideOf(groupFor(groups, txn, payoutId)).push(txn);
  }
}

function rejectAll(context: IdContext, txns: readonly Txn<unknown>[], payoutId: string, outcome: Outcome<unknown, unknown>) {
  for (const txn of txns) {
    outcome.rejections.push({ rule: context.rule, txn: refOf(txn), reason: REASONS.notFoundById(payoutId) });
  }
}

function settle<TLeft, TRight>(context: IdContext, group: IdGroup<TLeft, TRight>, outcome: Outcome<TLeft, TRight>): void {
  const { payoutId, left, right } = group;
  const [credit, ...otherCredits] = right;

  if (credit === undefined || left.length === 0) {
    rejectAll(context, [...left, ...right], payoutId, outcome);
    return;
  }

  consume(outcome, [...left, ...right]);

  if (otherCredits.length > 0) {
    const reason = REASONS.ambiguousById(payoutId, left.length, right.length);
    outcome.breaks.push({ type: BreakType.Ambiguous, left, right, reason });
    return;
  }

  const totals = totalsOf(left, context.feeOf);
  if (totals.net !== credit.amount) {
    const reason = REASONS.mismatchById(payoutId, left.length, totals, credit.amount, credit.currency);
    outcome.breaks.push({ type: BreakType.AmountMismatch, left, right, reason });
    return;
  }

  const reason = REASONS.matchedById(payoutId, left.length, totals);
  outcome.matches.push(payoutMatch(context.rule, left, credit, totals, reason));
}

/**
 * Groups the transactions by currency and payout id. One credit whose amount
 * is the group's net total → match; another amount → `amount_mismatch`; more
 * than one credit → `ambiguous`; no counterpart → passed on with a rejection.
 */
export function matchById<TLeft, TRight>(
  context: IdContext,
  left: readonly WithPayoutId<TLeft>[],
  right: readonly WithPayoutId<TRight>[],
  outcome: Outcome<TLeft, TRight>,
): void {
  const groups = new Map<string, IdGroup<unknown, unknown>>();
  addSide(groups, left, (group) => group.left);
  addSide(groups, right, (group) => group.right);

  for (const group of groups.values()) {
    settle(context, group as IdGroup<TLeft, TRight>, outcome);
  }
}
