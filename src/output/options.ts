/** Options shared by the report outputs. */
export interface OutputOptions {
  /**
   * BCP 47 locale of the amounts and of the labels, e.g. `"pt-BR"`. Labels
   * are in Portuguese for `pt-*`, in Spanish for `es-*`, in English for `en-*`,
   * and in the language set by `setLocale` otherwise. Default: `"en-US"`, or
   * `"pt-BR"` after `setLocale("pt-BR")`, the same on every machine.
   */
  readonly locale?: string;
}

/** Which transactions `toCSV` writes: only the breaks, or the matches too. */
export type CsvInclude = "breaks" | "all";

/** Options of `toCSV`. */
export interface CsvOutputOptions extends OutputOptions {
  /** Field separator. Use `";"` for spreadsheets in locales with a decimal comma. Default: `","`. */
  readonly delimiter?: string;

  /**
   * `"all"` also writes the matched transactions, with `type` `"matched"` and
   * the rule that matched them, for an audit. The columns are the same either
   * way. Default: `"breaks"`.
   */
  readonly include?: CsvInclude;
}
