import type { Messages } from "./reasons.js";

export const ES: Messages = {
  missingExternal: "ninguna regla encontró esta transacción en el lado externo (derecha)",
  missingInternal: "ninguna regla encontró esta transacción en el lado interno (izquierda)",
  overdue: (expected, days, asOf) =>
    `ninguna regla encontró esta transacción en el lado externo (derecha); debía liquidarse a más tardar el ${expected} ` +
    `(D+${days}), en la fecha de referencia ${asOf} o antes`,
  pendingSettlement: (expected, days, asOf) =>
    `aún no está en el lado externo (derecha), pero sigue dentro del plazo de liquidación: se espera a más tardar el ${expected} ` +
    `(D+${days}), después de la fecha de referencia ${asOf}`,
  invalidRules: 'Reconciler: "rules" debe ser un arreglo no vacío de instancias de Rule.',
  invalidSettlement:
    'Reconciler: "settlement" debe ser { calendar, days }, con un BusinessCalendar (p. ej., calendars.br()) ' +
    "y un entero no negativo de días hábiles.",
  invalidAsOf: (asOf) =>
    `Reconciler.run: "asOf" debe ser una fecha en formato AAAA-MM-DD, se recibió ${asOf}. ` +
    'Con settlement, pasa el último día que cubren los datos externos, p. ej., run(left, right, { asOf: "2026-12-07" }).',
};
