import type { Messages } from "./hints.js";

const ADD_A_BANK = "https://github.com/Dev-Etto/confere/blob/main/docs/cnab.md#how-to-add-a-bank";

export const PT_BR: Messages = {
  invalidEncoding: (encoding) => `parseCnab: encoding deve ser "latin1" ou "utf-8", recebeu ${JSON.stringify(encoding)}.`,
  invalidLayouts: "parseCnab: layouts deve ser uma lista de layouts CNAB.",
  invalidLayout: (index, problem) => `parseCnab: layouts[${index}] ${problem}`,
  layoutName: "deve ter um name.",
  layoutFormat: (format) => `format deve ser 240 ou 400, recebeu ${JSON.stringify(format)}.`,
  layoutBanks: 'banks deve ser uma lista de códigos de banco de três dígitos, por exemplo ["341"].',
  layoutSettled: 'settled deve ser uma lista de códigos de ocorrência, por exemplo ["06"].',
  layoutSegments: "segments deve ser uma lista não vazia de { match, fields }.",
  layoutMatch: (segment) => `segments[${segment}].match deve mapear posições para texto, por exemplo { 8: "3", 14: "T" }.`,
  layoutField: (segment, field) =>
    `segments[${segment}].fields.${field} não é um campo que o confere lê. Veja o tipo CnabFieldName.`,
  layoutPosition: (segment, field, format) =>
    `segments[${segment}].fields.${field} deve ser [início, fim], com 1 <= início <= fim <= ${format}.`,
  layoutDate: (segment, field) =>
    `segments[${segment}].fields.${field} deve ter 8 posições (DDMMAAAA) ou 6 (DDMMAA).`,
  layoutRequired: (field) => `não tem o campo ${field} em nenhum segmento.`,
  invalidReference: "fromCnab: reference deve ser uma função, por exemplo (record) => record.seuNumero.",
  empty: "o arquivo CNAB está vazio.",
  emptyHint: "Confira se o arquivo foi baixado inteiro do banco.",
  lineWidth: (line, width) => `a linha ${line} tem ${width} caracteres, mas linhas CNAB têm 240 ou 400.`,
  lineWidthHint: 'Confira se este é um arquivo de retorno CNAB. Um arquivo UTF-8 com acentos precisa de { encoding: "utf-8" }.',
  otherWidth: (line, width, format) => `a linha ${line} tem ${width} caracteres, mas o arquivo é CNAB ${format}.`,
  otherWidthHint: "Todas as linhas de um arquivo CNAB têm a mesma largura. O arquivo pode estar cortado ou editado à mão.",
  notReturnHeader: (format) => `a linha 1 não é o header de um arquivo de retorno CNAB ${format}.`,
  notReturnHeaderHint: "Um arquivo de remessa (enviado ao banco) não tem pagamentos: leia o retorno que o banco devolve.",
  unknownBank: (bank, format, names) =>
    `nenhum layout CNAB ${format} lê o banco ${JSON.stringify(bank)}. Layouts para CNAB ${format}: ${names.join(", ")}.`,
  unknownBankHint: `Passe um layout para o banco em { layouts }. Veja ${ADD_A_BANK}`,
  orphanSegment: (line, layout) =>
    `a linha ${line} continua um registro, mas nenhum registro do layout ${layout} começou antes dela.`,
  orphanSegmentHint: "No CNAB 240 cada segmento U vem logo depois do seu segmento T. O arquivo pode estar cortado ou fora de ordem.",
  invalidMoney: (line, field, value) => `linha ${line}: ${field} ${JSON.stringify(value)} não é um valor.`,
  invalidMoneyHint: "Valores CNAB são dígitos com dois decimais implícitos, por exemplo 000000000012345 para 123,45.",
  invalidDate: (line, field, value) => `linha ${line}: ${field} ${JSON.stringify(value)} não é uma data.`,
  invalidDateHint: "Datas CNAB são DDMMAAAA ou DDMMAA, por exemplo 01122026 ou 011226; zeros significam sem data.",
  noPaidAmount: (line) => `linha ${line}: o boleto foi liquidado, mas o registro não tem valor pago.`,
  noPaidAmountHint: "Confira o código de ocorrência e se o layout lê paidAmount.",
  noDate: (line) => `linha ${line}: o boleto foi liquidado, mas o registro não tem data de crédito nem de ocorrência.`,
  noDateHint: "Confira se o layout lê creditDate ou occurrenceDate.",
};
