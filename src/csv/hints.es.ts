import type { Messages } from "./hints.js";

export const ES: Messages = {
  invalidDelimiter: (delimiter) =>
    `parseCsv: delimiter debe ser un carácter distinto de las comillas y de los saltos de línea, se recibió ${JSON.stringify(delimiter)}.`,
  invalidQuote: (quote) => `parseCsv: quote debe ser un carácter que no sea un salto de línea, se recibió ${JSON.stringify(quote)}.`,
  invalidHeader: 'parseCsv: header debe ser true o una lista de nombres de columna distintos, p. ej., ["date", "amount"].',
  invalidEncoding: (encoding) => `parseCsv: encoding debe ser "utf-8" o "latin1", se recibió ${JSON.stringify(encoding)}.`,
  invalidSkipLines: (skipLines) => `parseCsv: skipLines debe ser un entero no negativo, se recibió ${JSON.stringify(skipLines)}.`,
  notUtf8: "el CSV no es UTF-8 válido.",
  notUtf8Hint: 'Los archivos exportados por Excel o por bancos brasileños suelen ser Latin-1: pasa { encoding: "latin1" }.',
  unclosedQuote: (line) => `línea ${line}: un campo entre comillas nunca se cierra.`,
  unclosedQuoteHint: 'Cierra las comillas, y escribe dos veces las comillas dentro de un campo entre comillas, p. ej., "di ""hola""".',
  textAfterQuote: (line) => `línea ${line}: hay texto después de las comillas de cierre de un campo.`,
  textAfterQuoteHint: "Un campo entre comillas termina en sus comillas de cierre: pon el valor completo dentro de las comillas.",
  fieldCount: (line, fields, columns) =>
    `la línea ${line} tiene ${fields} campo${fields === 1 ? "" : "s"}, pero el encabezado tiene ${columns}.`,
  fieldCountHint: "Revisa el delimitador, y pon entre comillas los valores que lo contienen.",
  duplicateColumn: (line, column) => `línea ${line}: la columna ${JSON.stringify(column)} aparece más de una vez en el encabezado.`,
  duplicateColumnHint: "Renombra una de las columnas, o pasa los nombres con { header: [...] } y skipLines: 1.",
  unknownColumn: (field, column, columns) =>
    `el mapeo lee ${field} de la columna ${JSON.stringify(column)}, pero el CSV no tiene esa columna. Sus columnas son: ${columns.map((name) => JSON.stringify(name)).join(", ")}.`,
  unknownColumnHint: "Usa el nombre de la columna exactamente como está en el encabezado, o pasa los nombres con { header: [...] }.",
  atLine: (line, detail) => `línea ${line}: ${detail}`,
  mappingFailedHint: "El mapeo lanzó un error al leer esta línea. Revisa el valor en el archivo.",
};
