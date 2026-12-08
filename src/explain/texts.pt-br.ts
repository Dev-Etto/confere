import type { TxnRef } from "#model";
import type { Messages } from "./texts.js";

const MAX_LISTED = 10;

const labelOf = (ref: TxnRef) => `${ref.id} (${ref.source})`;
const listOf = (refs: readonly TxnRef[]) => {
  const listed = refs.slice(0, MAX_LISTED).map(labelOf).join(", ");
  return refs.length > MAX_LISTED ? `${listed} e mais ${refs.length - MAX_LISTED}` : listed;
};

export const PT_BR: Messages = {
  matchedHeader: (txn) => `✓ ${txn} conciliou`,
  breakHeader: (txn) => `✗ ${txn} não conciliou`,
  txn: (id, source, amount, date) => `${id} (${source} · ${amount} · ${date})`,
  attempt: (rule, reason) => `  • ${rule}: ${reason}`,
  nearMiss: (rule, candidate, reason) => `  • ${rule}: quase conciliou com ${labelOf(candidate)}: ${reason}`,
  matched: (rule, counterparts, reason) => `  → ${rule} conciliou com ${listOf(counterparts)}: ${reason}`,
  breakAlone: (type, reason) => `  → ${type}: ${reason}`,
  breakWith: (type, counterparts, reason) => `  → ${type} com ${listOf(counterparts)}: ${reason}`,
  ambiguousId: (id, sources) =>
    `explain: o id ${JSON.stringify(id)} existe em mais de um lugar (origens: ${sources.join(", ")}). ` +
    "Passe { source, id }.",
};
