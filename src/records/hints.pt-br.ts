import type { Messages } from "./hints.js";

export const PT_BR: Messages = {
  noCurrency:
    'fromRecords: sem moeda. Mapeie uma coluna "currency", ou passe { currency } nas opções quando todos os registros tiverem a mesma.',
  noSource: 'fromRecords: "source" deve ser um texto não vazio, por exemplo { source: "bank" }.',
};
