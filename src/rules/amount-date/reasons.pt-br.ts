import type { Messages } from "./reasons.js";

export const PT_BR: Messages = {
  matched: (daysApart, tolerance) => `mesmo valor e moeda, ${daysApart} dia(s) de diferença (janela de ±${tolerance} dias)`,
  ambiguous: (leftCount, rightCount, tolerance) =>
    `${leftCount} transação(ões) na esquerda e ${rightCount} na direita têm o mesmo valor e moeda ` +
    `dentro de ±${tolerance} dias; a regra nunca adivinha quais andam juntas`,
  nearMiss: (date, daysOutside, tolerance) =>
    `mesmo valor e moeda em ${date}, mas ${daysOutside} dia(s) fora da janela de ±${tolerance} dias`,
  notFound: "nenhuma transação com o mesmo valor e moeda do outro lado",
};
