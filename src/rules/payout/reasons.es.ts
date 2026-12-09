import type { Messages } from "./reasons.js";
import type { PayoutTotals } from "./totals.js";

const sumOf = (totals: PayoutTotals) =>
  totals.fees === 0 ? `${totals.net}` : `${totals.gross} menos comisiones de ${totals.fees} = ${totals.net}`;

const payoutOf = (payoutId: string) => `el pago ${JSON.stringify(payoutId)}`;

const groupOf = (count: number, expected: string, totals: PayoutTotals) =>
  `las ${count} transacción(es) esperadas el ${expected} suman ${sumOf(totals)} (unidades menores)`;

export const ES: Messages = {
  matchedById: (payoutId, count, totals) =>
    `${payoutOf(payoutId)}: ${count} transacción(es) suman ${sumOf(totals)} (unidades menores), el monto del crédito`,
  mismatchById: (payoutId, count, totals, credit, currency) =>
    `${payoutOf(payoutId)}: ${count} transacción(es) suman ${sumOf(totals)}, pero el crédito es de ` +
    `${credit} ${currency} (unidades menores), una diferencia de ${totals.net - credit}`,
  ambiguousById: (payoutId, leftCount, rightCount) =>
    `${payoutOf(payoutId)} tiene ${leftCount} transacción(es) a la izquierda y ${rightCount} créditos a la derecha; ` +
    "la regla nunca adivina qué crédito paga qué transacciones",
  notFoundById: (payoutId) => `${payoutOf(payoutId)} no se encontró del otro lado`,
  matchedByWindow: (count, expected, days, totals, daysApart, tolerance) =>
    `${count} transacción(es) esperadas el ${expected} (D+${days}) suman ${sumOf(totals)} (unidades menores), ` +
    `el monto del crédito, con ${daysApart} día(s) de diferencia (ventana de ±${tolerance} días)`,
  ambiguousByWindow: (groupCount, creditCount, amount, currency, tolerance) =>
    `${groupCount} grupo(s) de transacciones y ${creditCount} crédito(s) cierran la misma suma de ${amount} ${currency} ` +
    `(unidades menores) dentro de ±${tolerance} días; la regla nunca adivina cuáles van juntos`,
  groupTooLarge: (count, expected, maxGroupSize) =>
    `las ${count} transacciones esperadas el ${expected} superan maxGroupSize (${maxGroupSize}), ` +
    "así que no se verificó su suma",
  groupDateMiss: (count, expected, totals, date, daysOutside, tolerance) =>
    `${groupOf(count, expected, totals)}; hay un crédito de ese monto el ${date}, ` +
    `${daysOutside} día(s) fuera de la ventana de ±${tolerance} días`,
  groupAmountMiss: (count, expected, totals, credit, currency) =>
    `${groupOf(count, expected, totals)}, pero el crédito más cercano es de ${credit} ${currency}, ` +
    `una diferencia de ${totals.net - credit}`,
  groupNotFound: (count, expected, totals, tolerance) =>
    `${groupOf(count, expected, totals)}, y ningún crédito dentro de ±${tolerance} días tiene ese monto`,
  creditDateMiss: (count, expected, daysOutside, tolerance) =>
    `${count} transacción(es) esperadas el ${expected} suman este monto, ` +
    `pero ${daysOutside} día(s) fuera de la ventana de ±${tolerance} días`,
  creditNotFound: (tolerance) => `ningún grupo de transacciones esperado dentro de ±${tolerance} días suma este monto`,
  difference: "fees",
  noGrouping: 'PayoutRule: indica un "payoutId", un "settlement" o ambos.',
  invalidPayoutId:
    'PayoutRule: "payoutId" debe ser una función que devuelva el id de pago de una transacción, ' +
    "o { left, right } con una función así para cada lado.",
  invalidSettlement:
    'PayoutRule: "settlement" debe ser { calendar, days }: un BusinessCalendar (p. ej., calendars.br()) ' +
    "y un entero no negativo de días hábiles (1 para D+1).",
  invalidMaxGroupSize: (value) => `PayoutRule: "maxGroupSize" debe ser un entero positivo, se recibió ${String(value)}.`,
  invalidFee: (value) =>
    `PayoutRule: "fee" debe ser un FeeRule o { percent, fixed, rounding }, se recibió ${value === null ? "null" : typeof value}.`,
};
