import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  contract:
    "Toda transação que uma regra recebe deve terminar em exatamente um de matches, breaks, left ou right. " +
    "Guarde as transações consumidas em um Set e filtre a entrada com ele.",
  contractBroken: (rule, received, placed, distinct) =>
    `a regra ${JSON.stringify(rule)} recebeu ${received} transações mas devolveu ${placed} (${distinct} distintas).`,
  invalidTolerance: (rule, toleranceDays) =>
    `${rule}: "toleranceDays" deve ser um inteiro não negativo, recebeu ${String(toleranceDays)}.`,
  invalidNormalize: (rule, normalize) => `${rule}: "normalize" deve ser um boolean ou uma função, recebeu ${typeof normalize}.`,
};
