import type { Messages } from "./hints.js";

const SIDES: Readonly<Record<string, string>> = { left: "izquierda", right: "derecha" };

export const ES: Messages = {
  contract:
    "Toda transacción que recibe una regla debe terminar en exactamente uno de matches, breaks, left o right. " +
    "Arma el resultado con RuleOutcome, que devuelve lo que no se ubicó, en su propio lado.",
  malformedResult: (rule) =>
    `la regla ${JSON.stringify(rule)} no devolvió { matches, breaks, left, right }, cada uno una lista, con listas left y right en cada match y break.`,
  contractBroken: (rule, side) =>
    `la regla ${JSON.stringify(rule)} no ubicó cada transacción de la ${SIDES[side] ?? side} que recibió ` +
    "exactamente una vez, en el mismo lado.",
  invalidTolerance: (rule, toleranceDays) =>
    `${rule}: "toleranceDays" debe ser un entero no negativo, se recibió ${String(toleranceDays)}.`,
  invalidNormalize: (rule, normalize) => `${rule}: "normalize" debe ser un boolean o una función, se recibió ${typeof normalize}.`,
};
