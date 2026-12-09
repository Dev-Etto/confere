import type { Messages } from "./reasons.js";

export const ES: Messages = {
  matched: (fee, daysApart, tolerance) =>
    `el monto menos una comisión de ${fee} (unidades menores) coincide, ` +
    `con ${daysApart} día(s) de diferencia (ventana de ±${tolerance} días)`,
  ambiguous: (leftCount, rightCount, tolerance) =>
    `${leftCount} transacción(es) a la izquierda y ${rightCount} a la derecha coinciden después de la comisión ` +
    `dentro de ±${tolerance} días; la regla nunca adivina cuáles van juntas`,
  nearMiss: (date, daysOutside, tolerance) =>
    `el monto después de la comisión coincide el ${date}, pero ${daysOutside} día(s) fuera de la ventana de ±${tolerance} días`,
  notFound: "ninguna transacción del otro lado con el monto después de la comisión",
  notFoundSameReference: "ninguna transacción del otro lado con la misma referencia y el monto después de la comisión",
  difference: "fee",
  invalidPercent: (percent) =>
    `FeeRule: "percent" debe ser un número de 0 a 100 con hasta seis decimales (3.99 es 3.99%), se recibió ${String(percent)}.`,
  invalidFixed: (fixed) =>
    `FeeRule: "fixed" debe ser un entero no negativo en unidades menores (R$ 0,50 es 50), se recibió ${String(fixed)}.`,
  noFee: 'FeeRule: indica un "percent", una comisión "fixed" o ambos; sin comisión, usa AmountDateRule.',
  invalidRounding: (rounding) =>
    `FeeRule: "rounding" debe ser "half-up", "half-even", "down" o "up", se recibió ${String(rounding)}.`,
  invalidFeeAmount: (amount) =>
    `FeeRule.feeOf: el monto debe ser un entero no negativo en unidades menores, se recibió ${String(amount)}.`,
  invalidSameReference: (value) => `FeeRule: "sameReference" debe ser un boolean, se recibió ${typeof value}.`,
};
