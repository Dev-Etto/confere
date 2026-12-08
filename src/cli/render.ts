import type { Report } from "#model";
import { toCSV, toMarkdown, toTable } from "#output";
import type { OutputOptions } from "#output";
import type { OutputFormat } from "./config.js";

const JSON_INDENT = 2;

const RENDERERS: Readonly<Record<OutputFormat, (report: Report, options: OutputOptions) => string>> = {
  table: toTable,
  csv: toCSV,
  md: toMarkdown,
  json: (report) => JSON.stringify(report, null, JSON_INDENT),
};

/** The report in the chosen format, without a trailing line break. */
export function render(report: Report, format: OutputFormat, locale: string | undefined): string {
  return RENDERERS[format](report, locale === undefined ? {} : { locale }).trimEnd();
}
