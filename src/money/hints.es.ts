import type { Messages } from "./hints.js";

export const ES: Messages = {
  notMoney: (value, type) => `el valor ${value} es de tipo ${type}, no un número ni un texto de dinero.`,
  invalidText: (value, currency) => `el valor ${value} no es un monto de dinero en ${currency}.`,
  tooManyDecimalsDetail: (value, currency, decimals) =>
    `el valor ${value} tiene más decimales de los que ${currency} permite (${decimals}).`,
  outsideSafeRange: (value, currency) =>
    `el valor ${value} en ${currency} está fuera del rango de enteros seguros en unidades menores.`,
  ambiguousDetail: (value, separator) =>
    `el valor ${value} es ambiguo: ${separator} puede ser separador de miles o decimal.`,
  notFinite: (value, currency) => `el valor ${value} en ${currency} no es un número finito.`,
  finite: 'Pasa un número finito o un texto de dinero, como "R$ 1.234,56".',
  tooManyDecimals:
    "Redondea el valor a los decimales de la moneda antes de convertir. La aritmética de punto flotante agrega " +
    "dígitos sueltos (0.1 + 0.2 es 0.30000000000000004): convierte cada valor con toMinor y suma las unidades menores.",
  safeRange:
    `Los valores deben convertirse a entre ${Number.MIN_SAFE_INTEGER} y ${Number.MAX_SAFE_INTEGER} unidades menores. ` +
    "Un valor tan grande suele ser un error de lectura, como leer una fecha o un id como monto.",
  moneyText:
    'Usa dígitos con signo, símbolo de moneda y separadores opcionales, p. ej., "R$ 1.234,56", "-1,234.56" ' +
    'o "1234.56". Pasa { locale } para texto con el formato de un locale específico.',
  ambiguous:
    'Un único "." o "," seguido de tres dígitos puede ser separador de miles o decimal. ' +
    'Pasa { locale } para indicar cuál, p. ej., toMinor("1.234", "BRL", { locale: "pt-BR" }).',
};
