import type { Messages } from "./hints.js";

const ADD_A_BANK = "https://github.com/Dev-Etto/confere/blob/main/docs/cnab.md#how-to-add-a-bank";

export const ES: Messages = {
  invalidEncoding: (encoding) => `parseCnab: encoding debe ser "latin1" o "utf-8", se recibió ${JSON.stringify(encoding)}.`,
  invalidLayouts: "parseCnab: layouts debe ser una lista de layouts CNAB.",
  invalidLayout: (index, problem) => `parseCnab: layouts[${index}] ${problem}`,
  layoutName: "debe tener un name.",
  layoutFormat: (format) => `format debe ser 240 o 400, se recibió ${JSON.stringify(format)}.`,
  layoutBanks: 'banks debe ser una lista de códigos de banco de tres dígitos, p. ej., ["341"].',
  layoutSettled: 'settled debe ser una lista de códigos de ocurrencia, p. ej., ["06"].',
  layoutSegments: "segments debe ser una lista no vacía de { match, fields }.",
  layoutMatch: (segment) => `segments[${segment}].match debe asignar posiciones a texto, p. ej., { 8: "3", 14: "T" }.`,
  layoutField: (segment, field) =>
    `segments[${segment}].fields.${field} no es un campo que confere lea. Consulta el tipo CnabFieldName.`,
  layoutPosition: (segment, field, format) =>
    `segments[${segment}].fields.${field} debe ser [inicio, fin], con 1 <= inicio <= fin <= ${format}.`,
  layoutDate: (segment, field) =>
    `segments[${segment}].fields.${field} debe tener 8 posiciones (DDMMAAAA) o 6 (DDMMAA).`,
  layoutRequired: (field) => `no tiene el campo ${field} en ningún segmento.`,
  invalidReference: "fromCnab: reference debe ser una función, p. ej., (record) => record.seuNumero.",
  empty: "el archivo CNAB está vacío.",
  emptyHint: "Verifica que el archivo se haya descargado completo del banco.",
  lineWidth: (line, width) => `la línea ${line} tiene ${width} caracteres, pero las líneas CNAB tienen 240 o 400.`,
  lineWidthHint: 'Verifica que sea un archivo de retorno CNAB. Un archivo UTF-8 con acentos necesita { encoding: "utf-8" }.',
  otherWidth: (line, width, format) => `la línea ${line} tiene ${width} caracteres, pero el archivo es CNAB ${format}.`,
  otherWidthHint: "Todas las líneas de un archivo CNAB tienen el mismo ancho. El archivo puede estar cortado o editado a mano.",
  notReturnHeader: (format) => `la línea 1 no es el encabezado de un archivo de retorno CNAB ${format} ("retorno").`,
  notReturnHeaderHint: "Un archivo de remessa (enviado al banco) no tiene pagos: lee el archivo de retorno que devuelve el banco.",
  unknownBank: (bank, format, names) =>
    `ningún layout CNAB ${format} lee el banco ${JSON.stringify(bank)}. Layouts para CNAB ${format}: ${names.join(", ")}.`,
  unknownBankHint: `Pasa un layout para el banco en { layouts }. Consulta ${ADD_A_BANK}`,
  orphanSegment: (line, layout) =>
    `la línea ${line} continúa un registro, pero ningún registro del layout ${layout} empezó antes.`,
  orphanSegmentHint: "En CNAB 240 cada segmento U va justo después de su segmento T. El archivo puede estar cortado o desordenado.",
  invalidMoney: (line, field, value) => `línea ${line}: ${field} ${JSON.stringify(value)} no es un monto.`,
  invalidMoneyHint: "Los montos CNAB son dígitos con dos decimales implícitos, p. ej., 000000000012345 para 123,45.",
  invalidDate: (line, field, value) => `línea ${line}: ${field} ${JSON.stringify(value)} no es una fecha.`,
  invalidDateHint: "Las fechas CNAB son DDMMAAAA o DDMMAA, p. ej., 01122026 o 011226; los ceros significan sin fecha.",
  noPaidAmount: (line) => `línea ${line}: el boleto está liquidado, pero el registro no tiene monto pagado.`,
  noPaidAmountHint: "Revisa el código de ocurrencia y que el layout lea paidAmount.",
  noDate: (line) => `línea ${line}: el boleto está liquidado, pero el registro no tiene fecha de crédito ni de ocurrencia.`,
  noDateHint: "Verifica que el layout lea creditDate u occurrenceDate.",
};
