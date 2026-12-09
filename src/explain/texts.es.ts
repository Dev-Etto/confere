import type { TxnRef } from "#model";
import type { Messages } from "./texts.js";

const MAX_LISTED = 10;

const labelOf = (ref: TxnRef) => `${ref.id} (${ref.source})`;
const listOf = (refs: readonly TxnRef[]) => {
  const listed = refs.slice(0, MAX_LISTED).map(labelOf).join(", ");
  return refs.length > MAX_LISTED ? `${listed} y ${refs.length - MAX_LISTED} más` : listed;
};

export const ES: Messages = {
  matchedHeader: (txn) => `✓ ${txn} concilió`,
  breakHeader: (txn) => `✗ ${txn} no concilió`,
  txn: (id, source, amount, date) => `${id} (${source} · ${amount} · ${date})`,
  attempt: (rule, reason) => `  • ${rule}: ${reason}`,
  nearMiss: (rule, candidate, reason) => `  • ${rule}: casi concilió con ${labelOf(candidate)}: ${reason}`,
  matched: (rule, counterparts, reason) => `  → ${rule} la concilió con ${listOf(counterparts)}: ${reason}`,
  breakAlone: (type, reason) => `  → ${type}: ${reason}`,
  breakWith: (type, counterparts, reason) => `  → ${type} con ${listOf(counterparts)}: ${reason}`,
  ambiguousId: (id, sources) =>
    `explain: el id ${JSON.stringify(id)} existe en más de un lugar (orígenes: ${sources.join(", ")}). ` +
    "Pasa { source, id } en su lugar.",
};
