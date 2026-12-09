import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TEXTS } from "./texts.js";

/** The name `confere init` writes and the CLI looks for first. */
export const CONFIG_FILE = "confere.config.ts";

const TEMPLATE = `import type { ConfereConfig } from "confere/cli";

export default {
  // Ready-made rules for Brazil: "pix" or "boleto". Remove it to use the
  // default rules: by reference, then by amount and date.
  preset: "pix",

  // Days apart the dates of the same transaction may be on each side.
  toleranceDays: 1,

  // Currency of files without a currency column.
  currency: "BRL",

  // Language of the messages: "en", "pt-BR" or "es".
  language: "pt-BR",

  // How to read your system's export (left side). Columns named id, amount,
  // date, reference... (or documento, valor, data, referencia...) are found
  // on their own; name the others here. units: "minor" when amounts are
  // already in centavos, as databases usually store them.
  internal: {
    source: "ledger",
    units: "minor",
    columns: { id: "id", amount: "amount_cents", date: "date", reference: "txid" },
  },

  // How to read the bank or PSP file (right side). With a Brazilian preset
  // it is read in pt-BR ("1.234,56", "31/12/2026"). OFX files need nothing.
  external: {
    source: "bank",
    csv: { delimiter: ";", encoding: "latin1", skipLines: 0 },
  },

  // Output: "table", "csv", "md" or "json". Flags win over this file.
  format: "table",
} satisfies ConfereConfig;
`;

/** Writes a commented `confere.config.ts` in `cwd`, and returns the message to show. */
export function init(cwd: string, force: boolean): string {
  const path = join(cwd, CONFIG_FILE);
  if (existsSync(path) && !force) {
    throw new Error(TEXTS.configExists(CONFIG_FILE));
  }

  writeFileSync(path, TEMPLATE);
  return TEXTS.configWritten(CONFIG_FILE);
}
