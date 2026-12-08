import type { Messages } from "./reasons.js";

export const PT_BR: Messages = {
  missingExternal: "nenhuma regra encontrou esta transação no lado externo (direita)",
  missingInternal: "nenhuma regra encontrou esta transação no lado interno (esquerda)",
  overdue: (expected, days, asOf) =>
    `nenhuma regra encontrou esta transação no lado externo (direita); ela deveria ter sido liquidada até ${expected} ` +
    `(D+${days}), na data de referência ${asOf} ou antes`,
  pendingSettlement: (expected, days, asOf) =>
    `ainda não está no lado externo (direita), mas está dentro do prazo de liquidação: esperada até ${expected} ` +
    `(D+${days}), depois da data de referência ${asOf}`,
  invalidRules: 'Reconciler: "rules" deve ser uma lista não vazia de instâncias de Rule.',
  invalidSettlement:
    'Reconciler: "settlement" deve ser { calendar, days }, com um BusinessCalendar (por exemplo calendars.br()) ' +
    "e um inteiro não negativo de dias úteis.",
  invalidAsOf: (asOf) =>
    `Reconciler.run: "asOf" deve ser uma data no formato AAAA-MM-DD, recebeu ${asOf}. ` +
    'Com settlement, passe o último dia coberto pelos dados externos, por exemplo run(left, right, { asOf: "2026-12-07" }).',
};
