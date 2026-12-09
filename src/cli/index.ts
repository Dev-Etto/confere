/**
 * The `confere` command line: `run` for scripts and the types of `confere.config.ts`.
 *
 * @module confere/cli
 */
export type { AmountUnits, CliPreset, CliSourceConfig, ConfereConfig, CsvField, OutputFormat } from "./config.js";
export { ExitCode, run } from "./run.js";
export type { CliIo } from "./run.js";
