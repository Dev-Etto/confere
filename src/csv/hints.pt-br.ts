import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  invalidDelimiter: (delimiter) =>
    `parseCsv: delimiter deve ser um caractere diferente das aspas e de quebras de linha, recebeu ${JSON.stringify(delimiter)}.`,
  invalidQuote: (quote) => `parseCsv: quote deve ser um caractere que não seja quebra de linha, recebeu ${JSON.stringify(quote)}.`,
  invalidHeader: 'parseCsv: header deve ser true ou uma lista de nomes de coluna distintos, por exemplo ["date", "amount"].',
  invalidEncoding: (encoding) => `parseCsv: encoding deve ser "utf-8" ou "latin1", recebeu ${JSON.stringify(encoding)}.`,
  invalidSkipLines: (skipLines) => `parseCsv: skipLines deve ser um inteiro não negativo, recebeu ${JSON.stringify(skipLines)}.`,
  notUtf8: "o CSV não é UTF-8 válido.",
  notUtf8Hint: 'Arquivos exportados pelo Excel ou por bancos brasileiros costumam ser Latin-1: passe { encoding: "latin1" }.',
  unclosedQuote: (line) => `linha ${line}: um campo entre aspas nunca é fechado.`,
  unclosedQuoteHint: 'Feche as aspas, e escreva aspas dentro de um campo entre aspas duas vezes, por exemplo "diga ""oi""".',
  textAfterQuote: (line) => `linha ${line}: há texto depois das aspas de fechamento de um campo.`,
  textAfterQuoteHint: "Um campo entre aspas termina nas aspas de fechamento: coloque o valor inteiro dentro das aspas.",
  fieldCount: (line, fields, columns) =>
    `a linha ${line} tem ${fields} campo${fields === 1 ? "" : "s"}, mas o cabeçalho tem ${columns}.`,
  fieldCountHint: "Confira o delimitador, e coloque entre aspas os valores que o contêm.",
  duplicateColumn: (line, column) => `linha ${line}: a coluna ${JSON.stringify(column)} aparece mais de uma vez no cabeçalho.`,
  duplicateColumnHint: "Renomeie uma das colunas, ou passe os nomes com { header: [...] } e skipLines: 1.",
  unknownColumn: (field, column, columns) =>
    `o mapeamento lê ${field} da coluna ${JSON.stringify(column)}, mas o CSV não tem essa coluna. As colunas dele são: ${columns.map((name) => JSON.stringify(name)).join(", ")}.`,
  unknownColumnHint: "Use o nome da coluna exatamente como está no cabeçalho, ou passe os nomes com { header: [...] }.",
  atLine: (line, detail) => `linha ${line}: ${detail}`,
  mappingFailedHint: "O mapeamento lançou um erro ao ler esta linha. Confira o valor no arquivo.",
};
