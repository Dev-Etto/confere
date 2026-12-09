import type { Messages } from "./hints.js";

const SIDES: Readonly<Record<string, string>> = { left: "esquerda", right: "direita" };

export const PT_BR: Messages = {
  contract:
    "Toda transação que uma regra recebe deve terminar em exatamente um de matches, breaks, left ou right. " +
    "Monte o resultado com RuleOutcome, que repassa o que não foi colocado, no seu próprio lado.",
  malformedResult: (rule) =>
    `a regra ${JSON.stringify(rule)} não devolveu { matches, breaks, left, right }, cada um uma lista, com listas left e right em cada match e break.`,
  contractBroken: (rule, side) =>
    `a regra ${JSON.stringify(rule)} não colocou cada transação da ${SIDES[side] ?? side} que recebeu exatamente uma vez, no mesmo lado.`,
  invalidTolerance: (rule, toleranceDays) =>
    `${rule}: "toleranceDays" deve ser um inteiro não negativo, recebeu ${String(toleranceDays)}.`,
  invalidNormalize: (rule, normalize) => `${rule}: "normalize" deve ser um boolean ou uma função, recebeu ${typeof normalize}.`,
};
