import type { Messages } from "./hints.js";

export const ES: Messages = {
  notANumber: (amount, where, type) => `el monto ${amount}${where} es de tipo ${type}, no un número.`,
  notFinite: (amount, where) => `el monto ${amount}${where} no es un número finito.`,
  notInteger: (amount, where) => `el monto ${amount}${where} no es un entero.`,
  notSafe: (amount, where) => `el monto ${amount}${where} está fuera del rango de enteros seguros.`,
  invalidCurrency: (currency, where) => `la moneda ${currency}${where} no es un código ISO 4217 válido.`,
  invalidDate: (date, where) => `la fecha ${date}${where} no es una fecha válida en formato AAAA-MM-DD.`,
  duplicateId: (id, source) => `la txn ${id} aparece más de una vez en el origen ${source}.`,
  txnWhere: (id) => ` (txn ${id})`,
  notAnObject: (value) => `una transacción debe ser un objeto, se recibió ${value}.`,
  notText: (field, value, id) => `${field} ${value} (txn ${id}) debe ser un texto no vacío.`,
  notOptionalText: (field, value, id) => `${field} ${value} (txn ${id}) debe ser un texto o quedar fuera.`,
  txnShape:
    "Una transacción es { id, source, amount, currency, date }, con reference y counterparty opcionales, todos texto salvo amount. Usa fromRecords para armarlas a partir de tus filas.",
  sharedSource: (source) => `el origen ${source} aparece en ambos lados de la conciliación.`,
  sharedSourceHint: 'Dale a cada lado su propio nombre de origen, p. ej., "ledger" para tu sistema y "bank" para el extracto.',
  minorUnits: "confere trabaja en unidades menores: R$ 10,50 debe ser 1050.",
  parseAmount:
    "Revisa cómo se leyó el monto: los montos deben ser enteros en la unidad menor de la moneda (p. ej., centavos).",
  safeRange:
    `Los montos deben estar entre ${Number.MIN_SAFE_INTEGER} y ${Number.MAX_SAFE_INTEGER}. ` +
    "Un valor tan grande suele ser un error de conversión, como multiplicar por 100 dos veces.",
  currency: 'Usa el código ISO 4217 de tres letras en mayúsculas, p. ej., "BRL", "USD" o "EUR".',
  date: 'Usa una fecha de calendario real, sin hora ni zona horaria, p. ej., "2026-12-03".',
  uniqueId:
    "Cada id debe ser único dentro de su origen. Usa un campo único (p. ej., la clave primaria " +
    "o el número de línea del extracto), o elimina la copia antes de conciliar.",
};
