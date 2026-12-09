import type { Messages } from "./texts.js";

export const PT_BR: Messages = {
  usage: `Uso:
  confere <interno> <externo> [opções]   concilia dois arquivos (.csv, .ofx ou .json)
  confere init [--force]                 cria um confere.config.ts comentado

Opções:
  --preset <pix|boleto>    regras prontas para o Brasil
  --tolerance <dias>       quantos dias as datas podem diferir (padrão 0)
  --format <table|csv|md|json>
                           formato da saída (padrão table)
  --currency <código>      moeda dos arquivos sem coluna de moeda, por exemplo BRL
  --locale <locale>        como os valores estão escritos nos arquivos e na saída, por exemplo pt-BR
  --lang <en|pt-BR>        idioma das mensagens (padrão: o do --locale)
  --as-of <AAAA-MM-DD>     último dia coberto pelo arquivo externo (padrão: a data mais recente dele)
  --config <caminho>       arquivo de configuração (padrão: confere.config.ts, .mjs ou .js)
  -h, --help               mostra esta ajuda
  -v, --version            mostra a versão

Códigos de saída: 0 sem divergências, 1 com divergências, 2 erro.
Transações ainda dentro do prazo de liquidação não são divergências ainda.`,
  error: (message) => `confere: ${message}`,
  seeHelp: "Rode confere --help para ver as opções.",
  wrongArguments: "esperava dois arquivos: confere <interno> <externo>",
  unsupportedFile: (path) => `não é possível ler "${path}": use um arquivo .csv, .ofx ou .json.`,
  invalidFormat: (format) => `--format deve ser table, csv, md ou json, recebeu "${format}".`,
  invalidPreset: (preset) => `--preset deve ser pix ou boleto, recebeu "${preset}".`,
  invalidTolerance: (tolerance) => `--tolerance deve ser um número inteiro de dias, recebeu "${tolerance}".`,
  notAnArray: (path) => `"${path}" deve conter um array JSON de transações.`,
  missingColumn: (field, names) =>
    `o CSV não tem coluna de ${field}. Use um destes nomes: ${names.join(", ")}, ou defina columns.${field} no confere.config.ts.`,
  configuredColumnMissing: (field, column) => `columns.${field} é "${column}", mas o CSV não tem essa coluna.`,
  missingCurrency: "o CSV não tem coluna de moeda. Passe --currency BRL, ou defina currency no confere.config.ts.",
  slashDateWithoutLocale: (date) =>
    `a data "${date}" precisa de um locale para separar o dia do mês. Passe --locale pt-BR ou --locale en-US.`,
  configNotLoaded: (path, reason) =>
    `não foi possível carregar "${path}": ${reason}
Uma configuração .ts precisa do Node.js 22.18 ou mais novo; em versões anteriores, renomeie para .mjs.`,
  inFile: (file, message) => `${file}: ${message}`,
  unknownOption: (option) => `opção desconhecida ${option}.`,
  missingValue: (option) => `${option} precisa de um valor, por exemplo ${option} 2.`,
  notMinorAmount: (amount) =>
    `o valor ${JSON.stringify(amount)} não é um inteiro em unidades menores. Tire units: "minor" se o arquivo escreve valores como 1234,56.`,
  configExists: (path) => `"${path}" já existe. Use --force para sobrescrever.`,
  configWritten: (path) => `${path} criado. Edite e depois rode: npx confere <interno> <externo>`,
};
