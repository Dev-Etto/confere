/** Options shared by the report outputs. */
export interface OutputOptions {
  /** BCP 47 locale used to format amounts, e.g. `"pt-BR"`. Default: `"en-US"`, the same on every machine. */
  readonly locale?: string;
}

/** Options of `toCSV`. */
export interface CsvOutputOptions extends OutputOptions {
  /** Field separator. Use `";"` for spreadsheets in locales with a decimal comma. Default: `","`. */
  readonly delimiter?: string;
}

/** The locale of the outputs when none is given. */
export const DEFAULT_LOCALE = "en-US";
