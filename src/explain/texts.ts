import type { TxnRef } from "#model";
import { translated } from "#i18n";
import { PT_BR } from "./texts.pt-br.js";
import { ES } from "./texts.es.js";

/** A payout can pay thousands of transactions: the text names the first ones and counts the rest. */
const MAX_LISTED = 10;

const labelOf = (ref: TxnRef) => `${ref.id} (${ref.source})`;
const listOf = (refs: readonly TxnRef[]) => {
  const listed = refs.slice(0, MAX_LISTED).map(labelOf).join(", ");
  return refs.length > MAX_LISTED ? `${listed} and ${refs.length - MAX_LISTED} more` : listed;
};

const EN = {
  matchedHeader: (txn: string) => `✓ ${txn} matched`,
  breakHeader: (txn: string) => `✗ ${txn} did not match`,
  txn: (id: string, source: string, amount: string, date: string) => `${id} (${source} · ${amount} · ${date})`,
  attempt: (rule: string, reason: string) => `  • ${rule}: ${reason}`,
  nearMiss: (rule: string, candidate: TxnRef, reason: string) =>
    `  • ${rule}: near miss with ${labelOf(candidate)}: ${reason}`,
  matched: (rule: string, counterparts: readonly TxnRef[], reason: string) =>
    `  → ${rule} matched it with ${listOf(counterparts)}: ${reason}`,
  breakAlone: (type: string, reason: string) => `  → ${type}: ${reason}`,
  breakWith: (type: string, counterparts: readonly TxnRef[], reason: string) =>
    `  → ${type} with ${listOf(counterparts)}: ${reason}`,
  ambiguousId: (id: string, sources: readonly string[]) =>
    `explain: id ${JSON.stringify(id)} exists in more than one place (sources: ${sources.join(", ")}). ` +
    "Pass { source, id } instead.",
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("explain.texts", { en: EN, "pt-BR": PT_BR, es: ES });
