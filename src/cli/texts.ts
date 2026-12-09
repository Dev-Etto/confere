import { translated } from "#i18n";
import { PT_BR } from "./texts.pt-br.js";
import { ES } from "./texts.es.js";
const EN = {
  usage: `Usage:
  confere <internal> <external> [options]   reconcile two files (.csv, .ofx or .json)
  confere init [--force]                    write a commented confere.config.ts

Options:
  --preset <pix|boleto>    ready-made rules for Brazil
  --tolerance <days>       days apart the dates may be (default 0)
  --format <table|csv|md|json>
                           output format (default table)
  --currency <code>        currency of files without a currency column, e.g. BRL
  --locale <locale>        how amounts are written in the files and shown, e.g. pt-BR
  --lang <en|pt-BR|es>     language of the messages (default: the one of --locale)
  --as-of <YYYY-MM-DD>     last day the external file covers (default: its latest date)
  --config <path>          configuration file (default: confere.config.ts, .mjs or .js)
  -h, --help               show this help
  -v, --version            show the version

Exit codes: 0 no divergences, 1 divergences found, 2 error.
Transactions still within their settlement term are not divergences yet.`,
  error: (message: string) => `confere: ${message}`,
  seeHelp: "Run confere --help for the options.",
  wrongArguments: "expected two files: confere <internal> <external>",
  unsupportedFile: (path: string) => `cannot read "${path}": use a .csv, .ofx or .json file.`,
  invalidFormat: (format: string) => `--format must be table, csv, md or json, got "${format}".`,
  invalidPreset: (preset: string) => `--preset must be pix or boleto, got "${preset}".`,
  invalidTolerance: (tolerance: string) => `--tolerance must be a whole number of days, got "${tolerance}".`,
  notAnArray: (path: string) => `"${path}" must hold a JSON array of transactions.`,
  missingColumn: (field: string, names: readonly string[]) =>
    `the CSV has no ${field} column. Name it one of ${names.join(", ")}, or set columns.${field} in confere.config.ts.`,
  configuredColumnMissing: (field: string, column: string) =>
    `columns.${field} is "${column}", but the CSV has no such column.`,
  missingCurrency:
    "the CSV has no currency column. Pass --currency BRL, or set currency in confere.config.ts.",
  slashDateWithoutLocale: (date: string) =>
    `date "${date}" needs a locale to tell the day from the month. Pass --locale pt-BR or --locale en-US.`,
  configNotLoaded: (path: string, reason: string) =>
    `cannot load "${path}": ${reason}\nA .ts config needs Node.js 22.18 or newer; on older versions, rename it to .mjs.`,
  inFile: (file: string, message: string) => `${file}: ${message}`,
  unknownOption: (option: string) => `unknown option ${option}.`,
  missingValue: (option: string) => `${option} needs a value, e.g. ${option} 2.`,
  notMinorAmount: (amount: string) =>
    `amount ${JSON.stringify(amount)} is not an integer in minor units. Remove units: "minor" if the file writes amounts like 1234.56.`,
  configExists: (path: string) => `"${path}" already exists. Use --force to overwrite it.`,
  configWritten: (path: string) => `Wrote ${path}. Edit it, then run: npx confere <internal> <external>`,
};

/** The messages of this module, in English. */
export type Messages = typeof EN;

export const TEXTS = translated("cli.texts", { en: EN, "pt-BR": PT_BR, es: ES });
