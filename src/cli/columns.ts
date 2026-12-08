import type { CsvRecord } from "#csv";
import type { CsvField } from "./config.js";
import { TEXTS } from "./texts.js";

/** The usual names of each column, in English and Portuguese, compared without case. */
const USUAL_NAMES: Readonly<Record<CsvField, readonly string[]>> = {
  id: ["id", "documento", "document", "fitid"],
  amount: ["amount", "valor", "value"],
  date: ["date", "data"],
  currency: ["currency", "moeda"],
  reference: ["reference", "referencia", "referência", "txid", "ref"],
  counterparty: ["counterparty", "contraparte", "nome", "name"],
};

/**
 * Finds the column of each field from the first record: the configured name,
 * or the first usual name present. The columns are the same on every line.
 */
export class ColumnFinder {
  readonly #configured: Partial<Record<CsvField, string>>;
  readonly #found = new Map<CsvField, string | undefined>();

  /** Uses the configured columns first, then the usual names. */
  constructor(configured: Partial<Record<CsvField, string>>) {
    this.#configured = configured;
  }

  /** The column of `field` in `record`, or `undefined` when there is none. */
  find(field: CsvField, record: CsvRecord): string | undefined {
    if (!this.#found.has(field)) {
      this.#found.set(field, this.#columnOf(field, record));
    }

    return this.#found.get(field);
  }

  #columnOf(field: CsvField, record: CsvRecord): string | undefined {
    const configured = this.#configured[field];
    if (configured === undefined) {
      return usualColumn(field, record);
    }

    if (!Object.hasOwn(record, configured)) {
      throw new Error(TEXTS.configuredColumnMissing(field, configured));
    }

    return configured;
  }

  /** The column of `field` in `record`; throws when there is none. */
  require(field: CsvField, record: CsvRecord): string {
    const column = this.find(field, record);
    if (column === undefined) {
      throw new Error(TEXTS.missingColumn(field, USUAL_NAMES[field]));
    }

    return column;
  }
}

function usualColumn(field: CsvField, record: CsvRecord): string | undefined {
  const names = new Set(USUAL_NAMES[field]);
  return Object.keys(record).find((column) => names.has(column.toLowerCase()));
}
