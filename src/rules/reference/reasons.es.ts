import type { Messages } from "./reasons.js";

export const ES: Messages = {
  matched: (reference) => `misma referencia ${JSON.stringify(reference)} y mismo monto`,
  amountMismatch: (reference, leftAmount, rightAmount, currency) =>
    `misma referencia ${JSON.stringify(reference)}, pero los montos difieren: ${leftAmount} vs ${rightAmount} ${currency} (unidades menores)`,
  ambiguous: (reference, leftCount, rightCount) =>
    `la referencia ${JSON.stringify(reference)} aparece ${leftCount}× a la izquierda y ${rightCount}× a la derecha; ` +
    "la regla nunca adivina cuáles van juntas",
  notFound: (reference) => `la referencia ${JSON.stringify(reference)} no se encontró del otro lado`,
};
