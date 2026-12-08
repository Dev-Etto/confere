/** Options shared by the report outputs. */
export interface OutputOptions {
  /**
   * BCP 47 locale of the amounts and of the labels, e.g. `"pt-BR"`. Labels
   * are in Portuguese for `pt-*`, in English for `en-*`, and in the language
   * set by `setLocale` otherwise. Default: `"en-US"`, or `"pt-BR"` after
   * `setLocale("pt-BR")`, the same on every machine.
   */
  readonly locale?: string;
}

/** Options of `toCSV`. */
export interface CsvOutputOptions extends OutputOptions {
  /** Field separator. Use `";"` for spreadsheets in locales with a decimal comma. Default: `","`. */
  readonly delimiter?: string;
}
