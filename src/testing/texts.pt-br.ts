import type { Messages } from "./texts.js";

const BLANK_LINE = "\n\n";

const withDetails = (headline: string, details: string) => `${headline}${BLANK_LINE}${details}`;
const counterpartOf = (counterpart: string | undefined) => (counterpart === undefined ? "" : ` com ${counterpart}`);

export const PT_BR: Messages = {
  notAReport: (matcher, received) =>
    `${matcher}: esperava um Report devolvido por confere() ou Reconciler.run, recebeu ${received}.`,
  notInReport: (txn) => `${txn} não está no relatório.`,
  noBreaks: (count, table) => withDetails(`esperava um relatório sem divergências, mas ele tem ${count}:`, table),
  someBreaks: (table) => withDetails("esperava um relatório com divergências, mas ele não tem nenhuma:", table),
  breakOfType: (type, table) =>
    withDetails(`esperava uma divergência do tipo ${type} no relatório, mas não há nenhuma:`, table),
  noBreakOfType: (type, table) =>
    withDetails(`esperava nenhuma divergência do tipo ${type} no relatório, mas há:`, table),
  breakOfTxn: (type, txn, explanation) =>
    withDetails(`esperava ${txn} em uma divergência do tipo ${type}, mas não está:`, explanation),
  noBreakOfTxn: (type, txn, explanation) =>
    withDetails(`esperava ${txn} fora de divergências do tipo ${type}, mas está:`, explanation),
  matched: (txn, counterpart, explanation) =>
    withDetails(`esperava que ${txn} conciliasse${counterpartOf(counterpart)}, mas não conciliou:`, explanation),
  notMatched: (txn, counterpart, explanation) =>
    withDetails(`esperava que ${txn} não conciliasse${counterpartOf(counterpart)}, mas conciliou:`, explanation),
};
