import type { CsvRecord } from "#csv";
import type { RecordMapping } from "#records";
import { toMinor } from "#money";
import { ColumnFinder } from "./columns.js";
import type { CliSourceConfig } from "./config.js";
import { TEXTS } from "./texts.js";

const SLASH_DATE = /^(?<first>\d{2})\/(?<second>\d{2})\/(?<year>\d{4})$/;
const MONTH_FIRST_LOCALE = "en-us";
const EMPTY = "";
const MINOR_UNITS = "minor";
const MINOR_AMOUNT = /^-?\d+$/;

/**
 * Builds the `fromCsv` mapping of a CSV whose columns are found by name:
 * amounts are read with `toMinor` in the source's locale, slash dates are
 * turned into `YYYY-MM-DD`, and without an id column the line number is the id.
 */
export class CsvMapping {
  readonly #columns: ColumnFinder;
  readonly #settings: CliSourceConfig;
  #lines = 0;

  /** Reads one file with the columns, currency and locale of its settings. */
  constructor(settings: CliSourceConfig) {
    this.#columns = new ColumnFinder(settings.columns ?? {});
    this.#settings = settings;
  }

  /** The mapping for `fromCsv`. Each instance numbers its lines once, so it reads one file. */
  toMapping(): RecordMapping<CsvRecord> {
    return {
      id: (record) => this.#id(record),
      amount: (record) => this.#amount(record),
      date: (record) => this.#date(record),
      currency: (record) => this.#currency(record),
      reference: (record) => this.#optional("reference", record),
      counterparty: (record) => this.#optional("counterparty", record),
    };
  }

  #id(record: CsvRecord): string {
    this.#lines += 1;
    const column = this.#columns.find("id", record);
    return column === undefined ? String(this.#lines) : cellOf(record, column);
  }

  #amount(record: CsvRecord): number {
    const { locale, units } = this.#settings;
    const text = cellOf(record, this.#columns.require("amount", record));
    if (units === MINOR_UNITS) {
      return minorAmountOf(text);
    }

    return toMinor(text, this.#currency(record), locale === undefined ? {} : { locale });
  }

  /** `31/12/2026` is day first, except in `en-US` (`12/31/2026`); other dates pass as they are. */
  #date(record: CsvRecord): string {
    const text = cellOf(record, this.#columns.require("date", record));
    const groups = SLASH_DATE.exec(text)?.groups;
    if (groups === undefined) {
      return text;
    }

    const { locale } = this.#settings;
    if (locale === undefined) {
      throw new Error(TEXTS.slashDateWithoutLocale(text));
    }

    const { first, second, year } = groups;
    return locale.toLowerCase() === MONTH_FIRST_LOCALE ? `${year}-${first}-${second}` : `${year}-${second}-${first}`;
  }

  #currency(record: CsvRecord): string {
    const column = this.#columns.find("currency", record);
    const currency = column === undefined ? this.#settings.currency : cellOf(record, column);
    if (currency === undefined) {
      throw new Error(TEXTS.missingCurrency);
    }

    return currency;
  }

  #optional(field: "reference" | "counterparty", record: CsvRecord): string | undefined {
    const column = this.#columns.find(field, record);
    const value = column === undefined ? EMPTY : cellOf(record, column);
    return value === EMPTY ? undefined : value;
  }
}

function minorAmountOf(text: string): number {
  const trimmed = text.trim();
  if (!MINOR_AMOUNT.test(trimmed)) {
    throw new Error(TEXTS.notMinorAmount(text));
  }

  return Number(trimmed);
}

/** The column was found in the record, so the cell exists. */
function cellOf(record: CsvRecord, column: string): string {
  return record[column] as string;
}
