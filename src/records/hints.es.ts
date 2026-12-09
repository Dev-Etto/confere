import type { Messages } from "./hints.js";

export const ES: Messages = {
  noCurrency:
    'fromRecords: sin moneda. Mapea una columna "currency", o pasa { currency } en las opciones cuando todos los registros tengan la misma.',
  noSource: 'fromRecords: "source" debe ser un texto no vacío, p. ej., { source: "bank" }.',
};
