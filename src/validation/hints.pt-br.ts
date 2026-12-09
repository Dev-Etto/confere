import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  notANumber: (amount, where, type) => `o valor ${amount}${where} é do tipo ${type}, não um número.`,
  notFinite: (amount, where) => `o valor ${amount}${where} não é um número finito.`,
  notInteger: (amount, where) => `o valor ${amount}${where} não é um inteiro.`,
  notSafe: (amount, where) => `o valor ${amount}${where} está fora da faixa de inteiros seguros.`,
  invalidCurrency: (currency, where) => `a moeda ${currency}${where} não é um código ISO 4217 válido.`,
  invalidDate: (date, where) => `a data ${date}${where} não é uma data válida no formato AAAA-MM-DD.`,
  duplicateId: (id, source) => `a txn ${id} aparece mais de uma vez na origem ${source}.`,
  txnWhere: (id) => ` (txn ${id})`,
  notAnObject: (value) => `uma transação deve ser um objeto, recebeu ${value}.`,
  notText: (field, value, id) => `${field} ${value} (txn ${id}) deve ser um texto não vazio.`,
  notOptionalText: (field, value, id) => `${field} ${value} (txn ${id}) deve ser um texto ou ficar de fora.`,
  txnShape:
    "Uma transação é { id, source, amount, currency, date }, com reference e counterparty opcionais, todos texto exceto amount. Use fromRecords para montá-las a partir das suas linhas.",
  sharedSource: (source) => `a origem ${source} aparece nos dois lados da conciliação.`,
  sharedSourceHint: 'Dê a cada lado o seu nome de origem, por exemplo "ledger" para o seu sistema e "bank" para o extrato.',
  minorUnits: "o confere trabalha em unidades menores: R$ 10,50 deve ser 1050.",
  parseAmount:
    "Confira como o valor foi lido: valores devem ser inteiros na unidade menor da moeda (por exemplo, centavos).",
  safeRange:
    `Valores devem estar entre ${Number.MIN_SAFE_INTEGER} e ${Number.MAX_SAFE_INTEGER}. ` +
    "Um valor tão grande costuma ser erro de conversão, como multiplicar por 100 duas vezes.",
  currency: 'Use o código ISO 4217 de três letras em maiúsculas, por exemplo "BRL", "USD" ou "EUR".',
  date: 'Use uma data de calendário real, sem hora nem fuso, por exemplo "2026-12-03".',
  uniqueId:
    "Cada id deve ser único na sua origem. Use um campo único (por exemplo, a chave primária " +
    "ou o número da linha do extrato), ou remova a cópia antes de conciliar.",
};
