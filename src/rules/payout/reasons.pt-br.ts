import type { Messages } from "./reasons.js";
import type { PayoutTotals } from "./totals.js";

const sumOf = (totals: PayoutTotals) =>
  totals.fees === 0 ? `${totals.net}` : `${totals.gross} menos taxas de ${totals.fees} = ${totals.net}`;

const payoutOf = (payoutId: string) => `o repasse ${JSON.stringify(payoutId)}`;

const groupOf = (count: number, expected: string, totals: PayoutTotals) =>
  `as ${count} transação(ões) esperadas em ${expected} somam ${sumOf(totals)} (unidades menores)`;

export const PT_BR: Messages = {
  matchedById: (payoutId, count, totals) =>
    `${payoutOf(payoutId)}: ${count} transação(ões) somam ${sumOf(totals)} (unidades menores), o valor do crédito`,
  mismatchById: (payoutId, count, totals, credit, currency) =>
    `${payoutOf(payoutId)}: ${count} transação(ões) somam ${sumOf(totals)}, mas o crédito é ` +
    `${credit} ${currency} (unidades menores), uma diferença de ${totals.net - credit}`,
  ambiguousById: (payoutId, leftCount, rightCount) =>
    `${payoutOf(payoutId)} tem ${leftCount} transação(ões) na esquerda e ${rightCount} créditos na direita; ` +
    "a regra nunca adivinha qual crédito paga quais transações",
  notFoundById: (payoutId) => `${payoutOf(payoutId)} não foi encontrado do outro lado`,
  matchedByWindow: (count, expected, days, totals, daysApart, tolerance) =>
    `${count} transação(ões) esperadas em ${expected} (D+${days}) somam ${sumOf(totals)} (unidades menores), ` +
    `o valor do crédito, ${daysApart} dia(s) de diferença (janela de ±${tolerance} dias)`,
  ambiguousByWindow: (groupCount, creditCount, amount, currency, tolerance) =>
    `${groupCount} grupo(s) de transações e ${creditCount} crédito(s) fecham a mesma soma de ${amount} ${currency} ` +
    `(unidades menores) dentro de ±${tolerance} dias; a regra nunca adivinha quais andam juntos`,
  groupTooLarge: (count, expected, maxGroupSize) =>
    `as ${count} transações esperadas em ${expected} passam de maxGroupSize (${maxGroupSize}), ` +
    "então a soma delas não foi conferida",
  groupDateMiss: (count, expected, totals, date, daysOutside, tolerance) =>
    `${groupOf(count, expected, totals)}; há um crédito desse valor em ${date}, ` +
    `${daysOutside} dia(s) fora da janela de ±${tolerance} dias`,
  groupAmountMiss: (count, expected, totals, credit, currency) =>
    `${groupOf(count, expected, totals)}, mas o crédito mais próximo é ${credit} ${currency}, ` +
    `uma diferença de ${totals.net - credit}`,
  groupNotFound: (count, expected, totals, tolerance) =>
    `${groupOf(count, expected, totals)}, e nenhum crédito dentro de ±${tolerance} dias tem esse valor`,
  creditDateMiss: (count, expected, daysOutside, tolerance) =>
    `${count} transação(ões) esperadas em ${expected} somam este valor, ` +
    `mas ${daysOutside} dia(s) fora da janela de ±${tolerance} dias`,
  creditNotFound: (tolerance) => `nenhum grupo de transações esperado dentro de ±${tolerance} dias soma este valor`,
  difference: "fees",
  noGrouping: 'PayoutRule: informe "payoutId", "settlement" ou os dois.',
  invalidPayoutId:
    'PayoutRule: "payoutId" deve ser uma função que devolve o id do repasse de uma transação, ' +
    "ou { left, right } com uma função dessas para cada lado.",
  invalidSettlement:
    'PayoutRule: "settlement" deve ser { calendar, days }: um BusinessCalendar (por exemplo calendars.br()) ' +
    "e um inteiro não negativo de dias úteis (1 para D+1).",
  invalidMaxGroupSize: (value) => `PayoutRule: "maxGroupSize" deve ser um inteiro positivo, recebeu ${String(value)}.`,
  invalidFee: (value) =>
    `PayoutRule: "fee" deve ser um FeeRule ou { percent, fixed, rounding }, recebeu ${value === null ? "null" : typeof value}.`,
};
