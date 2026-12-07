import type { Rejection, Txn } from "#model";
import { formatMoney } from "#money";
import { ExplanationStatus } from "./explanation.js";
import type { Placement } from "./report-index.js";
import { TEXTS } from "./texts.js";

/** Fixed, so the text is the same on every machine whatever its default locale. */
const TEXT_LOCALE = "en-US";

function describeTxn(txn: Txn<unknown>): string {
  return TEXTS.txn(txn.id, txn.source, formatMoney(txn.amount, txn.currency, TEXT_LOCALE), txn.date);
}

function describeAttempt(rejection: Rejection): string {
  if (rejection.candidate === undefined) {
    return TEXTS.attempt(rejection.rule, rejection.reason);
  }

  return TEXTS.nearMiss(rejection.rule, rejection.candidate, rejection.reason);
}

function describeVerdict(placement: Placement): string {
  if (placement.status === ExplanationStatus.Matched) {
    return TEXTS.matched(placement.rule, placement.counterparts, placement.reason);
  }

  if (placement.counterparts.length === 0) {
    return TEXTS.breakAlone(placement.breakType, placement.reason);
  }

  return TEXTS.breakWith(placement.breakType, placement.counterparts, placement.reason);
}

function headerOf(placement: Placement): string {
  const txn = describeTxn(placement.txn);
  return placement.status === ExplanationStatus.Matched ? TEXTS.matchedHeader(txn) : TEXTS.breakHeader(txn);
}

/** Header, then one line per rule that tried, then the verdict. */
export function renderText(placement: Placement, attempts: readonly Rejection[]): string {
  return [headerOf(placement), ...attempts.map(describeAttempt), describeVerdict(placement)].join("\n");
}
