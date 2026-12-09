import type { CsvOptions } from "#csv";
import type { Locale } from "#i18n";
import type { Rule } from "#rules";

/** Output format of the CLI. */
export type OutputFormat = "table" | "csv" | "md" | "json";

/** Ready-made rules of the CLI, from `confere/br`. */
export type CliPreset = "pix" | "boleto";

/** How a CSV writes amounts: in major units (`1234.56`) or as integers in minor units (`123456`). */
export type AmountUnits = "major" | "minor";

/** A field of a transaction that a CSV column fills. */
export type CsvField = "id" | "amount" | "date" | "currency" | "reference" | "counterparty";

/**
 * How the CLI reads one of the two files.
 *
 * @example
 * ```ts
 * const internal: CliSourceConfig = {
 *   source: "ledger",
 *   columns: { id: "order_id", amount: "total", date: "paid_at", reference: "txid" },
 * };
 * ```
 */
export interface CliSourceConfig {
  /** Name of the source in the report. Default: the file name without the extension. */
  readonly source?: string;

  /** Currency of every line, when the CSV has no currency column. */
  readonly currency?: string;

  /** Locale the amounts and slash dates of the CSV are written in, e.g. `"pt-BR"` (`1.234,56`, `31/12/2026`). */
  readonly locale?: string;

  /**
   * `"minor"` when the amount column already holds integers in minor units
   * (cents), as databases usually store them. Default: `"major"` (`1234.56`).
   */
  readonly units?: AmountUnits;

  /** How to read the CSV: delimiter, encoding, lines to skip... */
  readonly csv?: CsvOptions;

  /**
   * The CSV column of each field. Without it, the CLI looks for the usual
   * names, in English or Portuguese: `id`/`documento`, `amount`/`valor`,
   * `date`/`data`, `currency`/`moeda`, `reference`/`referencia`/`txid`,
   * `counterparty`/`nome`. Without an id column, the line number is the id.
   */
  readonly columns?: Partial<Record<CsvField, string>>;
}

/**
 * The `confere.config.ts` file of the CLI. Every option can also be given
 * as a flag, which wins over the file. `npx confere init` writes one with
 * comments.
 *
 * @example
 * ```ts
 * import type { ConfereConfig } from "confere/cli";
 *
 * export default {
 *   preset: "pix",
 *   internal: { columns: { reference: "txid" } },
 *   external: { csv: { encoding: "latin1", skipLines: 2 } },
 * } satisfies ConfereConfig;
 * ```
 */
export interface ConfereConfig {
  /** How to read the internal file (left side). */
  readonly internal?: CliSourceConfig;

  /** How to read the external file (right side). */
  readonly external?: CliSourceConfig;

  /** Ready-made rules for Brazil: `"pix"` or `"boleto"`. They read amounts as `pt-BR` and default to `BRL`. */
  readonly preset?: CliPreset;

  /** Your own rules, in order. They replace the preset and the default rules. */
  readonly rules?: readonly Rule[];

  /** Days apart the dates may be. Default: `0`. */
  readonly toleranceDays?: number;

  /** Currency of both files, when they have no currency column. */
  readonly currency?: string;

  /** Locale of both files and of the amounts in the output, unless a file sets its own. */
  readonly locale?: string;

  /** Language of the messages: `"en"`, `"pt-BR"` or `"es"`. Default: the language of `locale`, else English. */
  readonly language?: Locale;

  /** Last day the external file covers (`YYYY-MM-DD`), for settlement terms. Default: its latest date. */
  readonly asOf?: string;

  /** Output format. Default: `"table"`. */
  readonly format?: OutputFormat;
}
