import type { Messages } from "./reasons.js";

export const ES: Messages = {
  matched: (daysApart, tolerance) =>
    `mismo monto y moneda, con ${daysApart} día(s) de diferencia (ventana de ±${tolerance} días)`,
  ambiguous: (leftCount, rightCount, tolerance) =>
    `${leftCount} transacción(es) a la izquierda y ${rightCount} a la derecha tienen el mismo monto y moneda ` +
    `dentro de ±${tolerance} días; la regla nunca adivina cuáles van juntas`,
  nearMiss: (date, daysOutside, tolerance) =>
    `mismo monto y moneda el ${date}, pero ${daysOutside} día(s) fuera de la ventana de ±${tolerance} días`,
  notFound: "ninguna transacción con el mismo monto y moneda del otro lado",
};
