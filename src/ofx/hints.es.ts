import type { Messages } from "./hints.js";

export const ES: Messages = {
  invalidEncoding: (encoding) => `parseOfx: encoding debe ser "utf-8" o "latin1", se recibió ${JSON.stringify(encoding)}.`,
  invalidReference: "fromOfx: id y reference deben ser funciones, p. ej., reference: (transaction) => transaction.referenceNumber.",
  noStatement: "el archivo no tiene extracto bancario (STMTRS) ni de tarjeta de crédito (CCSTMTRS).",
  noStatementHint: "Verifica que el archivo sea una exportación de extracto OFX, y no una página vacía o de error en HTML.",
  missingField: (line, aggregate, field) => `línea ${line}: ${aggregate} no tiene ${field}.`,
  missingFieldHint: "El archivo del banco está incompleto. Expórtalo de nuevo, o repórtalo al banco.",
  invalidDate: (line, field, value) => `línea ${line}: ${field} ${JSON.stringify(value)} no es una fecha en formato AAAAMMDD.`,
  invalidDateHint: "Las fechas OFX empiezan con AAAAMMDD, p. ej., 20261201 o 20261201120000[-3:BRT].",
  invalidAmount: (line, field, value) => `línea ${line}: ${field} ${JSON.stringify(value)} no es un monto.`,
  atLine: (line, detail) => `línea ${line}: ${detail}`,
  invalidAmountHint: "Los montos OFX son decimales con punto o coma y sin separador de miles, p. ej., -12.90.",
};
