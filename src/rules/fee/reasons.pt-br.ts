import type { Messages } from "./reasons.js";

export const PT_BR: Messages = {
  matched: (fee, daysApart, tolerance) =>
    `o valor menos uma taxa de ${fee} (unidades menores) confere, ${daysApart} dia(s) de diferença (janela de ±${tolerance} dias)`,
  ambiguous: (leftCount, rightCount, tolerance) =>
    `${leftCount} transação(ões) na esquerda e ${rightCount} na direita conferem depois da taxa ` +
    `dentro de ±${tolerance} dias; a regra nunca adivinha quais andam juntas`,
  nearMiss: (date, daysOutside, tolerance) =>
    `o valor depois da taxa confere em ${date}, mas ${daysOutside} dia(s) fora da janela de ±${tolerance} dias`,
  notFound: "nenhuma transação do outro lado com o valor depois da taxa",
  notFoundSameReference: "nenhuma transação do outro lado com a mesma referência e o valor depois da taxa",
  difference: "fee",
  invalidPercent: (percent) =>
    `FeeRule: "percent" deve ser um número de 0 a 100 com no máximo seis decimais (3.99 é 3,99%), recebeu ${String(percent)}.`,
  invalidFixed: (fixed) =>
    `FeeRule: "fixed" deve ser um inteiro não negativo em unidades menores (R$ 0,50 é 50), recebeu ${String(fixed)}.`,
  noFee: 'FeeRule: informe "percent", uma taxa "fixed" ou as duas; sem taxa, use AmountDateRule.',
  invalidRounding: (rounding) =>
    `FeeRule: "rounding" deve ser "half-up", "half-even", "down" ou "up", recebeu ${String(rounding)}.`,
  invalidFeeAmount: (amount) =>
    `FeeRule.feeOf: o valor deve ser um inteiro não negativo em unidades menores, recebeu ${String(amount)}.`,
  invalidSameReference: (value) => `FeeRule: "sameReference" deve ser um boolean, recebeu ${typeof value}.`,
};
