import type { Messages } from "./texts.js";

const BLANK_LINE = "\n\n";

const withDetails = (headline: string, details: string) => `${headline}${BLANK_LINE}${details}`;
const counterpartOf = (counterpart: string | undefined) => (counterpart === undefined ? "" : ` con ${counterpart}`);

export const ES: Messages = {
  notAReport: (matcher, received) =>
    `${matcher}: se esperaba un Report devuelto por confere() o Reconciler.run, se recibió ${received}.`,
  notInReport: (txn) => `${txn} no está en el reporte.`,
  noBreaks: (count, table) => withDetails(`se esperaba un reporte sin discrepancias, pero tiene ${count}:`, table),
  someBreaks: (table) => withDetails("se esperaba un reporte con discrepancias, pero no tiene ninguna:", table),
  breakOfType: (type, table) =>
    withDetails(`se esperaba una discrepancia de tipo ${type} en el reporte, pero no hay ninguna:`, table),
  noBreakOfType: (type, table) =>
    withDetails(`se esperaba que el reporte no tuviera discrepancias de tipo ${type}, pero las tiene:`, table),
  breakOfTxn: (type, txn, explanation) =>
    withDetails(`se esperaba ${txn} en una discrepancia de tipo ${type}, pero no está:`, explanation),
  noBreakOfTxn: (type, txn, explanation) =>
    withDetails(`se esperaba ${txn} fuera de discrepancias de tipo ${type}, pero está:`, explanation),
  matched: (txn, counterpart, explanation) =>
    withDetails(`se esperaba que ${txn} conciliara${counterpartOf(counterpart)}, pero no concilió:`, explanation),
  notMatched: (txn, counterpart, explanation) =>
    withDetails(`se esperaba que ${txn} no conciliara${counterpartOf(counterpart)}, pero concilió:`, explanation),
};
