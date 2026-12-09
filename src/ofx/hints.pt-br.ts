import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  invalidEncoding: (encoding) => `parseOfx: encoding deve ser "utf-8" ou "latin1", recebeu ${JSON.stringify(encoding)}.`,
  invalidReference: "fromOfx: id e reference devem ser funções, por exemplo reference: (transaction) => transaction.referenceNumber.",
  noStatement: "o arquivo não tem extrato bancário (STMTRS) nem de cartão (CCSTMTRS).",
  noStatementHint: "Confira se o arquivo é uma exportação de extrato OFX, e não uma página vazia ou de erro em HTML.",
  missingField: (line, aggregate, field) => `linha ${line}: ${aggregate} não tem ${field}.`,
  missingFieldHint: "O arquivo do banco está incompleto. Exporte de novo, ou avise o banco.",
  invalidDate: (line, field, value) => `linha ${line}: ${field} ${JSON.stringify(value)} não é uma data no formato AAAAMMDD.`,
  invalidDateHint: "Datas OFX começam com AAAAMMDD, por exemplo 20261201 ou 20261201120000[-3:BRT].",
  invalidAmount: (line, field, value) => `linha ${line}: ${field} ${JSON.stringify(value)} não é um valor.`,
  atLine: (line, detail) => `linha ${line}: ${detail}`,
  invalidAmountHint: "Valores OFX são decimais com ponto ou vírgula e sem separador de milhar, por exemplo -12.90.",
};
