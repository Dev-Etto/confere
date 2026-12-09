import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  notMoney: (value, type) => `o valor ${value} é do tipo ${type}, não um número nem um texto de dinheiro.`,
  invalidText: (value, currency) => `o valor ${value} não é um valor em dinheiro em ${currency}.`,
  tooManyDecimalsDetail: (value, currency, decimals) =>
    `o valor ${value} tem mais casas decimais do que ${currency} permite (${decimals}).`,
  outsideSafeRange: (value, currency) =>
    `o valor ${value} em ${currency} está fora da faixa de inteiros seguros em unidades menores.`,
  ambiguousDetail: (value, separator) =>
    `o valor ${value} é ambíguo: ${separator} pode ser separador de milhar ou decimal.`,
  notFinite: (value, currency) => `o valor ${value} em ${currency} não é um número finito.`,
  finite: 'Passe um número finito ou um texto de dinheiro, como "R$ 1.234,56".',
  tooManyDecimals:
    "Arredonde o valor para as casas decimais da moeda antes de converter. Contas com float criam " +
    "dígitos a mais (0.1 + 0.2 é 0.30000000000000004): converta cada valor com toMinor e some as unidades menores.",
  safeRange:
    `Valores devem converter para entre ${Number.MIN_SAFE_INTEGER} e ${Number.MAX_SAFE_INTEGER} unidades menores. ` +
    "Um valor tão grande costuma ser erro de leitura, como ler uma data ou um id como valor.",
  moneyText:
    'Use dígitos com sinal, símbolo de moeda e separadores opcionais, por exemplo "R$ 1.234,56", "-1,234.56" ' +
    'ou "1234.56". Passe { locale } para texto formatado em um locale específico.',
  ambiguous:
    'Um único "." ou "," seguido de três dígitos pode ser separador de milhar ou decimal. ' +
    'Passe { locale } para dizer qual, por exemplo toMinor("1.234", "BRL", { locale: "pt-BR" }).',
};
