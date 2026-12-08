import type { Messages } from "./reasons.js";

export const PT_BR: Messages = {
  matched: (reference) => `mesma referência ${JSON.stringify(reference)} e mesmo valor`,
  amountMismatch: (reference, leftAmount, rightAmount, currency) =>
    `mesma referência ${JSON.stringify(reference)}, mas os valores diferem: ${leftAmount} vs ${rightAmount} ${currency} (unidades menores)`,
  ambiguous: (reference, leftCount, rightCount) =>
    `a referência ${JSON.stringify(reference)} aparece ${leftCount}× na esquerda e ${rightCount}× na direita; ` +
    "a regra nunca adivinha quais andam juntas",
  notFound: (reference) => `a referência ${JSON.stringify(reference)} não foi encontrada do outro lado`,
};
